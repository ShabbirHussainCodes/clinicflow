-- Public opening status must respect every clinic-wide closure.
--
-- The booking engine treats clinic-wide 'holiday' AND 'unavailable' blocks as
-- closed, but the public table policy exposes only holidays (staff reasons for
-- other blocks are private). This function returns the dates of all upcoming
-- clinic-wide closures in a sanitised form: a holiday keeps its public reason,
-- any other clinic-wide block is reported without its staff note. Individual
-- doctors' leave is never included and does not close the clinic.

create or replace function public.get_public_closures()
returns table (start_date date, end_date date, kind text, label text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.start_date,
         b.end_date,
         b.kind,
         case when b.kind = 'holiday' then b.reason else '' end as label
  from public.blocked_dates b
  where b.doctor_id is null
    and b.end_date >= (
      select (now() at time zone c.timezone)::date from public.clinics c limit 1
    )
  order by b.start_date, b.end_date
  limit 50;
$$;

revoke all on function public.get_public_closures() from public;
grant execute on function public.get_public_closures() to anon, authenticated;
