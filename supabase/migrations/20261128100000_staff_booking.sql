-- Staff booking: appointments taken by clinic staff over the phone or at the desk.
--
-- * Same rules as online booking: app_private.slots_for_day decides which times
--   exist (working hours, breaks, holidays, minimum notice, booking window and
--   other active appointments) and the exclusion constraint stays the final guard
--   against double booking.
-- * Server-side authorisation: admin_create_appointment starts with
--   app_private.require_admin().
-- * Idempotent: the form sends one attempt ID per appointment it creates, so a
--   double click or a retry after a lost response returns the SAME appointment.
--   Mappings share app_private.booking_attempts with online booking; the
--   fingerprint also covers source, initial status and the staff member.
-- * Recorded: appointments.source is 'phone' or 'walk_in', the 'created' history
--   entry carries the source, and changed_by names the staff member (as for
--   every other staff change).
-- * The per-phone cap on active bookings protects the PUBLIC form from abuse. It
--   is not applied to staff, who may book several family members on one number.
--
-- Forward-only. book_appointment, book_appointment_attempt and
-- recover_booking_attempt keep their signatures and behaviour.

-- ---------------------------------------------------------------------------
-- 1. Booking sources
-- ---------------------------------------------------------------------------

alter table public.appointments drop constraint if exists appointments_source_check;
alter table public.appointments add constraint appointments_source_check
  check (source in ('web', 'admin', 'phone', 'walk_in'));

comment on column public.appointments.source is
  'web = online booking form; phone / walk_in = taken by staff; admin = legacy staff booking';

-- The 'created' history entry records how the appointment was booked.
create or replace function app_private.appointments_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.appointment_status_history
    (appointment_id, event, to_status, changed_by, metadata)
  values (
    new.id, 'created', new.status, app_private.actor_admin_id(),
    jsonb_build_object('source', new.source)
  );

  perform app_private.enqueue_automation_event('appointment.created', new.id);
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Shared implementation for every booking path
-- ---------------------------------------------------------------------------

create or replace function app_private.create_appointment(
  p_doctor_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text,
  p_age_range text,
  p_visit_reason text,
  p_consent boolean,
  p_source text,
  p_status text,
  p_enforce_phone_cap boolean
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
  v_id uuid;
  v_attempt integer := 0;
begin
  if p_source is null or p_source not in ('web', 'phone', 'walk_in') then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'source');
  end if;
  if p_status is null or p_status not in ('pending', 'confirmed') then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'status');
  end if;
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

  -- Always lock phone before doctor (see booking_attempts migration).
  perform pg_advisory_xact_lock(
    pg_catalog.hashtextextended('clinicflow:phone:' || v_phone, 0)
  );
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

  if p_enforce_phone_cap then
    select count(*) into v_active
    from public.appointments a
    where a.patient_phone = v_phone
      and a.status in ('pending', 'confirmed')
      and a.start_at > now();

    if v_active >= v_clinic.max_active_bookings_per_phone then
      return jsonb_build_object('ok', false, 'error', 'too_many_bookings');
    end if;
  end if;

  loop
    v_attempt := v_attempt + 1;
    begin
      insert into public.appointments (
        doctor_id, service_id, start_at, end_at, status,
        patient_name, patient_phone, patient_email, age_range, visit_reason,
        consent_given, consent_at, source
      ) values (
        p_doctor_id, p_service_id, v_slot.slot_start, v_slot.slot_end, p_status,
        v_name, v_phone, v_email, v_age, v_reason,
        true, now(), p_source
      )
      returning id, reference into v_id, v_reference;

      return jsonb_build_object('ok', true, 'reference', v_reference, 'id', v_id);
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

-- Online booking keeps its exact behaviour: pending, source 'web', phone cap on.
-- The public answer is unchanged (the appointment id is not exposed).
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
language sql
volatile
security definer
set search_path = ''
as $$
  select app_private.create_appointment(
    p_doctor_id, p_service_id, p_start_at, p_patient_name, p_patient_phone,
    p_patient_email, p_age_range, p_visit_reason, p_consent, 'web', 'pending', true
  ) - 'id';
$$;

-- ---------------------------------------------------------------------------
-- 3. Staff API
-- ---------------------------------------------------------------------------

create or replace function public.admin_create_appointment(
  p_attempt_id uuid,
  p_doctor_id uuid,
  p_service_id uuid,
  p_start_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_source text,
  p_status text,
  p_consent boolean,
  p_patient_email text default null,
  p_age_range text default null,
  p_visit_reason text default null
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
  v_appt public.appointments;
  v_result jsonb;
begin
  perform app_private.require_admin();

  if p_attempt_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'attempt');
  end if;
  if p_source is null or p_source not in ('phone', 'walk_in') then
    return jsonb_build_object('ok', false, 'error', 'invalid_input', 'field', 'source');
  end if;

  v_hash := app_private.booking_attempt_hash(p_attempt_id);
  v_fingerprint := pg_catalog.sha256(
    app_private.booking_request_fingerprint(
      p_doctor_id, p_service_id, p_start_at, p_patient_name, p_patient_phone,
      p_patient_email, p_age_range, p_visit_reason, p_consent
    )
    || pg_catalog.convert_to(
      pg_catalog.concat_ws(E'\x1f', 'staff', p_source, coalesce(p_status, ''),
        coalesce((select auth.uid())::text, '')),
      'UTF8'
    )
  );

  -- Lock order: attempt -> phone -> doctor, the same as online booking.
  perform pg_advisory_xact_lock(
    pg_catalog.hashtextextended('clinicflow:attempt:' || encode(v_hash, 'hex'), 0)
  );

  select * into v_existing from app_private.booking_attempts where attempt_hash = v_hash;
  if found then
    if v_existing.expires_at <= now() then
      return jsonb_build_object('ok', false, 'error', 'attempt_expired');
    end if;
    select * into v_appt from public.appointments a where a.id = v_existing.appointment_id;
    if v_existing.request_fingerprint <> v_fingerprint then
      return jsonb_build_object(
        'ok', false, 'error', 'attempt_mismatch',
        'reference', v_appt.reference, 'id', v_appt.id
      );
    end if;
    return jsonb_build_object(
      'ok', true, 'reference', v_appt.reference, 'id', v_appt.id,
      'status', v_appt.status, 'replayed', true
    );
  end if;

  v_result := app_private.create_appointment(
    p_doctor_id, p_service_id, p_start_at, p_patient_name, p_patient_phone,
    p_patient_email, p_age_range, p_visit_reason, p_consent, p_source, p_status, false
  );

  if (v_result ->> 'ok')::boolean then
    insert into app_private.booking_attempts (
      attempt_hash, request_fingerprint, appointment_id, created_at, expires_at
    ) values (
      v_hash, v_fingerprint, (v_result ->> 'id')::uuid, now(), now() + interval '24 hours'
    );
    return v_result || jsonb_build_object('status', p_status, 'replayed', false);
  end if;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Staff names in the appointment history
-- ---------------------------------------------------------------------------

-- Active staff may see each other's names, so the history can say who changed
-- what. Writes remain service-role only.
create policy admin_profiles_read_by_admins on public.admin_profiles
  for select to authenticated
  using (app_private.is_admin());

-- ---------------------------------------------------------------------------
-- 5. Privileges
-- ---------------------------------------------------------------------------

revoke all on function app_private.create_appointment(uuid, uuid, timestamptz, text, text, text, text, text, boolean, text, text, boolean)
  from public, anon, authenticated;
revoke all on function app_private.create_web_appointment(uuid, uuid, timestamptz, text, text, text, text, text, boolean)
  from public, anon, authenticated;

revoke all on function public.admin_create_appointment(uuid, uuid, uuid, timestamptz, text, text, text, text, boolean, text, text, text)
  from public, anon;
grant execute on function public.admin_create_appointment(uuid, uuid, uuid, timestamptz, text, text, text, text, boolean, text, text, text)
  to authenticated;
