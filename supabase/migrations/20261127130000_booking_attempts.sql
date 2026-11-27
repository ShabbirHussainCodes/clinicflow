-- Recover a booking after a lost response (idempotent booking attempts).
--
-- The website generates a high-entropy attempt ID for each finalised booking
-- submission and resends the same ID when the outcome is uncertain. The
-- database binds that ID to the canonical normalised request and to the
-- resulting appointment in the SAME transaction as the booking itself, so:
--   * same ID + same request   -> the original reference, no new appointment;
--   * same ID + other request  -> explicit 'attempt_mismatch';
--   * failed booking           -> no mapping row (the retry is evaluated again);
--   * expired ID               -> 'attempt_expired', never "booking failed".
--
-- The attempt ID is treated as a short-lived secret: only its SHA-256 digest is
-- stored, the mapping table lives in app_private (not exposed through the API)
-- and nothing here logs it. Lock order is attempt -> phone -> doctor.
--
-- Forward-only: public.book_appointment keeps its signature and behaviour for
-- existing direct callers; it now delegates to the shared implementation.

-- ---------------------------------------------------------------------------
-- 1. Shared booking implementation (moved unchanged from book_appointment)
-- ---------------------------------------------------------------------------

create or replace function app_private.create_web_appointment(
  p_doctor_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text,
  p_age_range text,
  p_visit_reason text,
  p_consent boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_clinic public.clinics;
  v_slot record;
  v_name text := btrim(coalesce(p_patient_name, ''));
  v_phone text := btrim(coalesce(p_patient_phone, ''));
  v_email text := nullif(btrim(coalesce(p_patient_email, '')), '');
  v_age text := nullif(btrim(coalesce(p_age_range, '')), '');
  v_reason text := nullif(btrim(coalesce(p_visit_reason, '')), '');
  v_active integer;
  v_reference text;
  v_attempt integer := 0;
begin
  if p_doctor_id is null or p_service_id is null or p_start_at is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'slot');
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'patient_name');
  end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'patient_phone');
  end if;
  if v_email is not null
     and (char_length(v_email) > 254 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'patient_email');
  end if;
  if v_age is not null and v_age not in ('0-12', '13-17', '18-30', '31-45', '46-60', '61+') then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'age_range');
  end if;
  if v_reason is not null and char_length(v_reason) > 300 then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'visit_reason');
  end if;
  if p_consent is not true then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'consent');
  end if;

  select * into v_clinic from public.clinics limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'slot_unavailable');
  end if;

  -- Always lock phone before doctor. Different doctors must share the same
  -- per-phone booking cap; counting without this lock races across doctors.
  perform pg_advisory_xact_lock(
    pg_catalog.hashtextextended('clinicflow:phone:' || v_phone, 0)
  );

  -- Serialise concurrent bookings for the same doctor. The exclusion
  -- constraint below is still the final guard if this were ever bypassed.
  perform pg_advisory_xact_lock(
    pg_catalog.hashtextextended('clinicflow:doctor:' || p_doctor_id::text, 0)
  );

  select s.slot_start, s.slot_end into v_slot
  from app_private.slots_for_day(
    p_doctor_id,
    p_service_id,
    (p_start_at at time zone v_clinic.timezone)::date
  ) s
  where s.slot_start = p_start_at;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'slot_unavailable');
  end if;

  select count(*) into v_active
  from public.appointments a
  where a.patient_phone = v_phone
    and a.status in ('pending', 'confirmed')
    and a.start_at > now();

  if v_active >= v_clinic.max_active_bookings_per_phone then
    return jsonb_build_object('ok', false, 'error', 'too_many_bookings');
  end if;

  loop
    v_attempt := v_attempt + 1;
    begin
      insert into public.appointments (
        doctor_id, service_id, start_at, end_at, status,
        patient_name, patient_phone, patient_email, age_range, visit_reason,
        consent_given, consent_at, source
      ) values (
        p_doctor_id, p_service_id, v_slot.slot_start, v_slot.slot_end, 'pending',
        v_name, v_phone, v_email, v_age, v_reason,
        true, now(), 'web'
      )
      returning reference into v_reference;

      return jsonb_build_object('ok', true, 'reference', v_reference);
    exception
      when exclusion_violation then
        return jsonb_build_object('ok', false, 'error', 'slot_unavailable');
      when unique_violation then
        -- Astronomically unlikely reference collision: retry with a new one.
        if v_attempt >= 5 then
          raise;
        end if;
    end;
  end loop;
end;
$$;

create or replace function public.book_appointment(
  p_doctor_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text default null,
  p_age_range text default null,
  p_visit_reason text default null,
  p_consent boolean default false
)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select app_private.create_web_appointment(
    p_doctor_id, p_service_id, p_start_at, p_patient_name, p_patient_phone,
    p_patient_email, p_age_range, p_visit_reason, p_consent
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Private attempt mapping
-- ---------------------------------------------------------------------------

create table app_private.booking_attempts (
  -- SHA-256 of the attempt ID; the raw secret is never stored.
  attempt_hash bytea primary key check (octet_length(attempt_hash) = 32),
  -- SHA-256 of the canonical normalised request, computed here (never by the browser).
  request_fingerprint bytea not null check (octet_length(request_fingerprint) = 32),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint booking_attempts_expiry_after_creation check (expires_at > created_at)
);

create index booking_attempts_expires_idx on app_private.booking_attempts (expires_at);
create index booking_attempts_appointment_idx on app_private.booking_attempts (appointment_id);

alter table app_private.booking_attempts enable row level security;
revoke all on app_private.booking_attempts from public, anon, authenticated, service_role;

create or replace function app_private.booking_attempt_hash(p_attempt_id uuid)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.sha256(pg_catalog.convert_to('clinicflow:attempt:' || p_attempt_id::text, 'UTF8'));
$$;

-- Canonical request: the same normalisation the booking applies, plus
-- whitespace collapsing and a lower-case e-mail, so equivalent resubmissions
-- match and any meaningful difference does not.
create or replace function app_private.booking_request_fingerprint(
  p_doctor_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text,
  p_age_range text,
  p_visit_reason text,
  p_consent boolean
)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.concat_ws(
    E'\x1f',
    coalesce(p_doctor_id::text, ''),
    coalesce(p_service_id::text, ''),
    coalesce(extract(epoch from p_start_at)::text, ''),
    regexp_replace(btrim(coalesce(p_patient_name, '')), '\s+', ' ', 'g'),
    btrim(coalesce(p_patient_phone, '')),
    lower(btrim(coalesce(p_patient_email, ''))),
    btrim(coalesce(p_age_range, '')),
    regexp_replace(btrim(coalesce(p_visit_reason, '')), '\s+', ' ', 'g'),
    coalesce(p_consent, false)::text
  ), 'UTF8'));
$$;

-- ---------------------------------------------------------------------------
-- 3. Public API
-- ---------------------------------------------------------------------------

create or replace function public.book_appointment_attempt(
  p_attempt_id uuid,
  p_doctor_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text default null,
  p_age_range text default null,
  p_visit_reason text default null,
  p_consent boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_hash bytea;
  v_fingerprint bytea;
  v_existing app_private.booking_attempts;
  v_reference text;
  v_result jsonb;
begin
  if p_attempt_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'attempt');
  end if;

  v_hash := app_private.booking_attempt_hash(p_attempt_id);
  v_fingerprint := app_private.booking_request_fingerprint(
    p_doctor_id, p_service_id, p_start_at, p_patient_name, p_patient_phone,
    p_patient_email, p_age_range, p_visit_reason, p_consent
  );

  -- Serialise every request that carries this attempt ID before looking at
  -- the mapping. create_web_appointment then takes phone and doctor locks.
  perform pg_advisory_xact_lock(
    pg_catalog.hashtextextended('clinicflow:attempt:' || encode(v_hash, 'hex'), 0)
  );

  select * into v_existing from app_private.booking_attempts where attempt_hash = v_hash;
  if found then
    if v_existing.expires_at <= now() then
      return jsonb_build_object('ok', false, 'error', 'attempt_expired');
    end if;
    if v_existing.request_fingerprint <> v_fingerprint then
      return jsonb_build_object('ok', false, 'error', 'attempt_mismatch');
    end if;
    -- Replay is resolved before any availability check: the slot may now be
    -- occupied by this very appointment.
    select a.reference into v_reference
    from public.appointments a where a.id = v_existing.appointment_id;
    return jsonb_build_object('ok', true, 'reference', v_reference, 'replayed', true);
  end if;

  v_result := app_private.create_web_appointment(
    p_doctor_id, p_service_id, p_start_at, p_patient_name, p_patient_phone,
    p_patient_email, p_age_range, p_visit_reason, p_consent
  );

  if (v_result ->> 'ok')::boolean then
    insert into app_private.booking_attempts (
      attempt_hash, request_fingerprint, appointment_id, created_at, expires_at
    )
    select v_hash, v_fingerprint, a.id, now(), now() + interval '24 hours'
    from public.appointments a
    where a.reference = v_result ->> 'reference';

    -- Bounded housekeeping. Expired rows are kept for a week so a late retry
    -- is answered "expired" rather than treated as a brand-new request.
    delete from app_private.booking_attempts
    where attempt_hash in (
      select b.attempt_hash from app_private.booking_attempts b
      where b.expires_at < now() - interval '7 days'
      limit 100
    );

    return v_result || jsonb_build_object('replayed', false);
  end if;

  -- Failures leave no mapping: a retry is evaluated again from scratch.
  return v_result;
end;
$$;

-- Answers "was a booking saved for this attempt?" after a reload. It waits for
-- any in-flight transaction that holds the same attempt lock, so a booking
-- that is committing right now is reported as found rather than missing.
create or replace function public.recover_booking_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_hash bytea;
  v_existing app_private.booking_attempts;
  v_reference text;
begin
  if p_attempt_id is null then
    return jsonb_build_object('status', 'not_found');
  end if;
  v_hash := app_private.booking_attempt_hash(p_attempt_id);

  perform pg_advisory_xact_lock(
    pg_catalog.hashtextextended('clinicflow:attempt:' || encode(v_hash, 'hex'), 0)
  );

  select * into v_existing from app_private.booking_attempts where attempt_hash = v_hash;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if v_existing.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;

  select a.reference into v_reference
  from public.appointments a where a.id = v_existing.appointment_id;
  return jsonb_build_object('status', 'found', 'reference', v_reference);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Privileges
-- ---------------------------------------------------------------------------

revoke all on function app_private.create_web_appointment(uuid, uuid, timestamptz, text, text, text, text, text, boolean)
  from public, anon, authenticated;
revoke all on function app_private.booking_attempt_hash(uuid) from public, anon, authenticated;
revoke all on function app_private.booking_request_fingerprint(uuid, uuid, timestamptz, text, text, text, text, text, boolean)
  from public, anon, authenticated;

revoke all on function public.book_appointment_attempt(uuid, uuid, uuid, timestamptz, text, text, text, text, text, boolean)
  from public;
revoke all on function public.recover_booking_attempt(uuid) from public;
grant execute on function public.book_appointment_attempt(uuid, uuid, uuid, timestamptz, text, text, text, text, text, boolean)
  to anon, authenticated;
grant execute on function public.recover_booking_attempt(uuid) to anon, authenticated;
