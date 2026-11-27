-- Bounded automation dispatch with explicit claim ownership.
--
-- Each claim now issues a fresh claim token per event. Bookkeeping calls
-- (prepare/complete/fail/release) must present that token, so a dispatcher
-- whose lease expired and whose events were reclaimed by another run can no
-- longer overwrite the new owner's state. The application additionally bounds
-- each run by a time budget well inside the lease (src/lib/events/dispatcher.ts)
-- and releases claimed events it did not start, so they are retried promptly.
--
-- Delivery stays AT LEAST ONCE: consumers must still de-duplicate on event id.
-- Changed signatures replace the old functions (no ambiguous overloads in
-- PostgREST); the only caller is the dispatcher route, updated in the same release.

alter table public.automation_events add column claim_token uuid;

drop function public.claim_automation_events(integer, integer);
drop function public.prepare_automation_event(uuid);
drop function public.complete_automation_event(uuid);
drop function public.fail_automation_event(uuid, text, integer);

create function public.claim_automation_events(
  p_limit integer default 10,
  p_lock_seconds integer default 120
)
returns table (id uuid, event_type text, payload jsonb, attempts integer, claim_token uuid)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Also catches reminders that expired naturally or predate the reminder trigger.
  update public.automation_events e
  set status = 'discarded', discarded_at = now(), locked_until = null, claim_token = null,
      last_error = 'Reminder no longer matches an upcoming active appointment.'
  where e.event_type = 'appointment.reminder_due'
    and e.status in ('pending', 'failed', 'dead', 'processing')
    and not app_private.reminder_is_current(e);

  return query
  update public.automation_events e
  set status = 'processing', attempts = e.attempts + 1,
      last_attempt_at = now(),
      locked_until = now() + make_interval(secs => greatest(p_lock_seconds, 10)),
      claim_token = gen_random_uuid()
  where e.id in (
    select c.id from public.automation_events c
    where (c.status in ('pending', 'failed') and c.next_attempt_at <= now())
       or (c.status = 'processing' and c.locked_until < now())
    order by c.next_attempt_at, c.created_at
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  )
  returning e.id, e.event_type, e.payload, e.attempts, e.claim_token;
end;
$$;

-- Recheck each claimed reminder immediately before the external HTTP request:
-- staff can change an appointment while earlier items in the batch are sent.
-- Returns false when the caller no longer owns the event.
create function public.prepare_automation_event(p_event_id uuid, p_claim_token uuid)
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
  where id = p_event_id and status = 'processing' and claim_token = p_claim_token;
  if not found then return false; end if;

  if v_event.event_type = 'appointment.reminder_due'
     and not app_private.reminder_is_current(v_event) then
    update public.automation_events
    set status = 'discarded', discarded_at = now(), locked_until = null, claim_token = null,
        last_error = 'Reminder no longer matches an upcoming active appointment.'
    where id = p_event_id and status = 'processing' and claim_token = p_claim_token;
    return false;
  end if;
  return true;
end;
$$;

create function public.complete_automation_event(p_event_id uuid, p_claim_token uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.automation_events
  set status = 'delivered', delivered_at = now(), locked_until = null,
      last_error = null, claim_token = null
  where id = p_event_id and status = 'processing' and claim_token = p_claim_token;
  return found;
end;
$$;

-- Records a failed delivery. Retries use exponential backoff
-- (30 s, 1 m, 2 m, ... capped at 1 h); after p_max_attempts the event is
-- parked as "dead" until an administrator retries it.
create function public.fail_automation_event(
  p_event_id uuid,
  p_claim_token uuid,
  p_error text,
  p_max_attempts integer default 8
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.automation_events e
  set status = case when e.attempts >= greatest(p_max_attempts, 1) then 'dead' else 'failed' end,
      next_attempt_at = now() + least(
        make_interval(secs => 30 * power(2, greatest(e.attempts - 1, 0))::integer),
        interval '1 hour'
      ),
      locked_until = null,
      claim_token = null,
      last_error = left(coalesce(p_error, 'unknown error'), 500)
  where e.id = p_event_id and e.status = 'processing' and e.claim_token = p_claim_token;
  return found;
end;
$$;

-- Returns a claimed event the dispatcher did not start (time budget reached)
-- to the queue immediately. The claim did not count as a delivery attempt.
create function public.release_automation_event(p_event_id uuid, p_claim_token uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.automation_events e
  set status = 'pending',
      attempts = greatest(e.attempts - 1, 0),
      next_attempt_at = now(),
      locked_until = null,
      claim_token = null
  where e.id = p_event_id and e.status = 'processing' and e.claim_token = p_claim_token;
  return found;
end;
$$;

revoke all on function public.claim_automation_events(integer, integer) from public, anon, authenticated;
revoke all on function public.prepare_automation_event(uuid, uuid) from public, anon, authenticated;
revoke all on function public.complete_automation_event(uuid, uuid) from public, anon, authenticated;
revoke all on function public.fail_automation_event(uuid, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.release_automation_event(uuid, uuid) from public, anon, authenticated;

grant execute on function public.claim_automation_events(integer, integer) to service_role;
grant execute on function public.prepare_automation_event(uuid, uuid) to service_role;
grant execute on function public.complete_automation_event(uuid, uuid) to service_role;
grant execute on function public.fail_automation_event(uuid, uuid, text, integer) to service_role;
grant execute on function public.release_automation_event(uuid, uuid) to service_role;
