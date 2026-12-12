create type public.network_anomaly_severity as enum ('low', 'medium', 'high');

alter table public.pwps
  add column address text,
  add column registered_at timestamptz;

alter table public.pibos
  add column annual_plastic_usage_kg numeric(14, 3);

alter table public.certificates
  add column invoice_irn text,
  add column certificate_address text;

alter table public.ctos
  add column total_intake_kg numeric(14, 3),
  add column source_state text,
  add column issuing_body text;
alter table public.pwp_records
  add column inspection_date date;

create table public.gstn_irn_cache (
  irn text primary key,
  seller_gstin text not null,
  buyer_gstin text not null,
  valid boolean not null,
  verified_at timestamptz not null default now()
);

create table public.network_anomalies (
  id integer generated always as identity primary key,
  community_id text not null,
  pwp_ids jsonb not null,
  pibo_ids jsonb not null,
  total_certs_kg numeric(16, 3) not null,
  total_capacity_kg numeric(16, 3) not null,
  ratio numeric(10, 4) not null,
  detected_at timestamptz not null default now(),
  severity public.network_anomaly_severity not null
);

create table public.anomaly_scores (
  id integer generated always as identity primary key,
  pwp_id uuid not null references public.pwps(id) on delete cascade,
  score numeric(8, 6) not null,
  features jsonb not null,
  computed_at timestamptz not null default now()
);
create index anomaly_scores_pwp_computed_idx
  on public.anomaly_scores (pwp_id, computed_at);

create table public.transfer_records (
  id integer generated always as identity primary key,
  cert_id text not null,
  from_pibo uuid references public.pibos(id) on delete set null,
  to_pibo uuid references public.pibos(id) on delete set null,
  quantity_kg numeric(14, 3) not null check (quantity_kg >= 0),
  transferred_at timestamptz not null,
  source text not null
);

alter table public.gstn_irn_cache enable row level security;
alter table public.network_anomalies enable row level security;
alter table public.anomaly_scores enable row level security;
alter table public.transfer_records enable row level security;

create policy "regulators can read network anomalies"
on public.network_anomalies for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb'));

create policy "regulators can read PWP anomaly scores"
on public.anomaly_scores for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb'));

revoke all on public.gstn_irn_cache from public, anon, authenticated;
revoke all on public.network_anomalies from public, anon;
revoke all on public.anomaly_scores from public, anon;
revoke all on public.transfer_records from public, anon, authenticated;
grant select on public.network_anomalies, public.anomaly_scores
  to authenticated;
grant select, insert, update, delete on public.gstn_irn_cache,
  public.network_anomalies, public.anomaly_scores, public.transfer_records
  to service_role;
grant usage, select on all sequences in schema public to service_role;
