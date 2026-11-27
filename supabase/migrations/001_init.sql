create extension if not exists pgcrypto;

create table public.pwps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  name text not null,
  gstin text not null,
  registered_capacity numeric(14, 3) not null check (registered_capacity >= 0),
  status text not null check (status in ('ACTIVE', 'INACTIVE', 'SUSPENDED')),
  cto_expiry date
);

create table public.pibos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  name text not null,
  gstin text not null,
  annual_target numeric(14, 3) not null check (annual_target >= 0),
  credits_held numeric(14, 3) not null check (credits_held >= 0),
  status text not null check (status in ('ACTIVE', 'INACTIVE', 'SUSPENDED'))
);

create table public.ctos (
  id uuid primary key default gen_random_uuid(),
  pwp_id uuid not null references public.pwps (id) on delete restrict,
  number text not null,
  issue_date date not null,
  expiry_date date not null,
  status text not null check (status in ('ACTIVE', 'EXPIRED', 'REVOKED')),
  check (expiry_date >= issue_date)
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  external_id text not null,
  pwp_id uuid not null references public.pwps (id) on delete restrict,
  pibo_id uuid not null references public.pibos (id) on delete restrict,
  quantity numeric(14, 3) not null check (quantity > 0),
  recycled_content numeric(5, 2) not null check (recycled_content between 0 and 100),
  issue_date timestamptz not null,
  expiry_date timestamptz not null,
  status text not null check (status in ('ACTIVE', 'REVOKED', 'EXPIRED')),
  check (expiry_date >= issue_date)
);

create index ctos_pwp_id_idx on public.ctos (pwp_id);
create index certificates_external_id_idx on public.certificates (external_id);
create index certificates_pwp_issue_date_idx on public.certificates (pwp_id, issue_date);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid,
  entity_table text not null,
  action text not null,
  "user" text,
  "timestamp" timestamptz not null default now()
);

create index audit_log_entity_idx on public.audit_log (entity_table, entity_id);

create function public.reject_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only';
end;
$$;

create trigger audit_log_append_only
before update or delete on public.audit_log
for each row execute function public.reject_audit_log_mutation();

alter table public.pwps enable row level security;
alter table public.pibos enable row level security;
alter table public.ctos enable row level security;
alter table public.certificates enable row level security;
alter table public.audit_log enable row level security;

create policy "pwp owner or regulator can read pwps"
on public.pwps for select to authenticated
using (
  owner_id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'cpcb', 'spcb')
);

create policy "pibo owner or regulator can read pibos"
on public.pibos for select to authenticated
using (
  owner_id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'cpcb', 'spcb')
);

create policy "pwp owner or regulator can read ctos"
on public.ctos for select to authenticated
using (
  exists (
    select 1
    from public.pwps
    where pwps.id = ctos.pwp_id
      and (
        pwps.owner_id = (select auth.uid())
        or (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'cpcb', 'spcb')
      )
  )
);

create policy "owners or regulators can read certificates"
on public.certificates for select to authenticated
using (
  exists (
    select 1
    from public.pibos
    where pibos.id = certificates.pibo_id
      and pibos.owner_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.pwps
    where pwps.id = certificates.pwp_id
      and pwps.owner_id = (select auth.uid())
  )
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'cpcb', 'spcb')
);

create policy "regulators can read audit log"
on public.audit_log for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'cpcb', 'spcb'));

create view public.public_certificates as
select
  pibos.name as pibo_name,
  certificates.status,
  certificates.recycled_content
from public.certificates
join public.pibos on pibos.id = certificates.pibo_id;

revoke all on public.certificates from public, anon, authenticated;
revoke all on public.public_certificates from public;
grant select on public.public_certificates to anon, authenticated;
