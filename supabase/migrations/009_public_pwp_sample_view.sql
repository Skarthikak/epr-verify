begin;

revoke all on table public.real_pwp_records, public.real_source_summaries
  from public, anon, authenticated;

drop policy if exists "public can read source-backed PWP records"
  on public.real_pwp_records;
drop policy if exists "public can read source-backed dashboard summaries"
  on public.real_source_summaries;

create or replace view public.public_real_pwp_samples
  with (security_barrier = true)
as
select
  id,
  unit_name,
  state_code,
  source_name,
  fetched_at
from public.real_pwp_records
where fact_check_status = 'unverifiable';

revoke all on table public.public_real_pwp_samples from public, anon, authenticated;
grant select on table public.public_real_pwp_samples to anon, authenticated;

commit;
