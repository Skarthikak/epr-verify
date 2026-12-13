begin;

create table if not exists public.real_pwp_records (
  id uuid primary key default gen_random_uuid(),
  unit_name text not null,
  address text,
  state_code text not null,
  registration_type text,
  source_url text not null,
  source_name text not null
    check (source_name in ('CPCB_PWP_PDF', 'MPCB_DASHBOARD')),
  fetched_at timestamptz not null default now(),
  fact_check_status text not null default 'pending'
    check (fact_check_status in ('pending', 'verified', 'discrepancy', 'unverifiable')),
  fact_check_notes text,
  created_at timestamptz not null default now()
);

create index if not exists real_pwp_records_sample_idx
  on public.real_pwp_records (fact_check_status, state_code, fetched_at desc);
create index if not exists real_pwp_records_identity_idx
  on public.real_pwp_records (lower(trim(unit_name)), state_code);

create table if not exists public.real_source_summaries (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  total_received integer not null check (total_received >= 0),
  total_disposed integer not null check (total_disposed >= 0),
  compliance_pct numeric(6, 2) not null,
  source_url text not null,
  source_name text not null
    check (source_name = 'MPCB_DASHBOARD'),
  fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists real_source_summaries_fetched_idx
  on public.real_source_summaries (source_name, fetched_at desc);

alter table public.real_pwp_records enable row level security;
alter table public.real_source_summaries enable row level security;

revoke all on table public.real_pwp_records, public.real_source_summaries
  from public, anon, authenticated;
grant select on table public.real_pwp_records, public.real_source_summaries
  to anon, authenticated;
grant all on table public.real_pwp_records, public.real_source_summaries
  to service_role;

drop policy if exists "public can read source-backed PWP records"
  on public.real_pwp_records;
create policy "public can read source-backed PWP records"
  on public.real_pwp_records for select to anon, authenticated
  using (true);

drop policy if exists "public can read source-backed dashboard summaries"
  on public.real_source_summaries;
create policy "public can read source-backed dashboard summaries"
  on public.real_source_summaries for select to anon, authenticated
  using (true);

commit;
