-- Protect the per-phone cap across doctors and retire obsolete reminder events.
-- Forward-only migration: existing bookings and lifecycle history are preserved.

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

alter table public.automation_events
  drop constraint automation_events_status_check,
  add constraint automation_events_status_check
    check (status in ('pending', 'processing', 'delivered', 'failed', 'dead', 'discarded')),
  add column discarded_at timestamptz;

create or replace function app_private.reminder_is_current(p_event public.automation_events)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.appointments a
    where a.id = p_event.appointment_id
      and a.status in ('pending', 'confirmed')
      and a.consent_given
      and a.start_at > now()
      and a.start_at = (p_event.payload #>> '{data,appointment,start_at}')::timestamptz
  );
$$;

-- Discard immediately when staff cancel, finish or move an appointment. Keep
-- the row and dedupe key for audit; discarded reminders cannot be retried.
create or replace function app_private.discard_changed_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.automation_events e
  set status = 'discarded', discarded_at = now(), locked_until = null,
      last_error = 'Reminder no longer matches an upcoming active appointment.'
  where e.appointment_id = new.id
    and e.event_type = 'appointment.reminder_due'
    and e.status in ('pending', 'failed', 'dead', 'processing')
    and not app_private.reminder_is_current(e);
  return null;
end;
$$;

create trigger appointments_discard_changed_reminders
  after update of status, start_at, consent_given on public.appointments
  for each row execute function app_private.discard_changed_reminders();

create or replace function public.claim_automation_events(
  p_limit integer default 10,
  p_lock_seconds integer default 120
)
returns table (id uuid, event_type text, payload jsonb, attempts integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Also catches reminders that expired naturally or predate this migration.
  update public.automation_events e
  set status = 'discarded', discarded_at = now(), locked_until = null,
      last_error = 'Reminder no longer matches an upcoming active appointment.'
  where e.event_type = 'appointment.reminder_due'
    and e.status in ('pending', 'failed', 'dead', 'processing')
    and not app_private.reminder_is_current(e);

  return query
  update public.automation_events e
  set status = 'processing', attempts = e.attempts + 1,
      last_attempt_at = now(),
      locked_until = now() + make_interval(secs => greatest(p_lock_seconds, 10))
  where e.id in (
    select c.id from public.automation_events c
    where (c.status in ('pending', 'failed') and c.next_attempt_at <= now())
       or (c.status = 'processing' and c.locked_until < now())
    order by c.next_attempt_at, c.created_at
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  )
  returning e.id, e.event_type, e.payload, e.attempts;
end;
$$;

-- Recheck each claimed reminder immediately before the external HTTP request:
-- staff can change an appointment while earlier items in the batch are sent.
create or replace function public.prepare_automation_event(p_event_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_event public.automation_events;
begin
  select * into v_event from public.automation_events
  where id = p_event_id and status = 'processing';
  if not found then return false; end if;

  if v_event.event_type = 'appointment.reminder_due'
     and not app_private.reminder_is_current(v_event) then
    update public.automation_events
    set status = 'discarded', discarded_at = now(), locked_until = null,
        last_error = 'Reminder no longer matches an upcoming active appointment.'
    where id = p_event_id and status = 'processing';
    return false;
  end if;
  return true;
end;
$$;

revoke all on function app_private.reminder_is_current(public.automation_events) from public, anon, authenticated;
revoke all on function app_private.discard_changed_reminders() from public, anon, authenticated;
revoke all on function public.prepare_automation_event(uuid) from public, anon, authenticated;
grant execute on function public.prepare_automation_event(uuid) to service_role;

-- Discarded payloads also contain patient contact details: apply the same
-- retention policy, without mislabelling an unsent reminder as delivered.
create or replace function public.purge_delivered_automation_events(p_older_than_days integer default 30)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  delete from public.automation_events
  where (status = 'delivered' and delivered_at < now() - make_interval(days => greatest(p_older_than_days, 1)))
     or (status = 'discarded' and discarded_at < now() - make_interval(days => greatest(p_older_than_days, 1)));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
