create type public.profile_role as enum ('pibo', 'pwp', 'spcb', 'cpcb', 'ngt');
create type public.certificate_status as enum ('active', 'expired', 'revoked');
create type public.verification_verdict as enum ('verified', 'flagged', 'unavailable');

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  role public.profile_role not null,
  company_name text,
  gstin text,
  created_at timestamptz not null default now()
);

drop view if exists public.public_certificates;

alter table public.certificates
  drop constraint if exists certificates_status_check;
alter table public.certificates rename column external_id to cert_id;
alter table public.certificates rename column quantity to quantity_kg;
alter table public.certificates alter column quantity_kg type numeric(14, 3)
  using (quantity_kg * 1000)::numeric(14, 3);
alter table public.certificates alter column status type public.certificate_status
  using (
    case upper(status)
      when 'ACTIVE' then 'active'
      when 'EXPIRED' then 'expired'
      when 'REVOKED' then 'revoked'
    end
  )::public.certificate_status;
create view public.public_certificates as
select
  pibos.name as pibo_name,
  certificates.status,
  certificates.recycled_content
from public.certificates
join public.pibos on pibos.id = certificates.pibo_id;
revoke all on public.public_certificates from public;
grant select on public.public_certificates to anon, authenticated;

alter table public.certificates
  add column category text not null default 'unspecified',
  add column created_at timestamptz not null default now();
create unique index certificates_cert_id_unique on public.certificates (cert_id);
drop index if exists public.certificates_external_id_idx;

create table public.pwp_records (
  id uuid primary key default gen_random_uuid(),
  pwp_id uuid not null unique references public.pwps (id) on delete restrict,
  registered_capacity_kg numeric(14, 3) not null check (registered_capacity_kg >= 0),
  state text not null,
  spcb_cert_no text,
  valid_until date
);

insert into public.pwp_records (
  pwp_id,
  registered_capacity_kg,
  state,
  valid_until
)
select
  id,
  (registered_capacity * 1000)::numeric(14, 3),
  'Unknown',
  cto_expiry
from public.pwps
on conflict (pwp_id) do nothing;

create table public.verification_runs (
  id uuid primary key default gen_random_uuid(),
  cert_id text not null,
  initiated_by uuid references public.profiles (id) on delete set null,
  check_results jsonb not null,
  verdict public.verification_verdict not null,
  "timestamp" timestamptz not null default now()
);
create index verification_runs_cert_id_idx
  on public.verification_runs (cert_id);

alter table public.audit_log rename to audit_log_legacy;
drop table public.audit_log_legacy;

create table public.audit_log (
  id bigserial primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_table text not null,
  target_id text not null,
  old_values jsonb,
  new_values jsonb,
  prev_hash text,
  current_hash text not null,
  created_at timestamptz not null default now()
);
create index audit_log_target_idx on public.audit_log (target_table, target_id);
create unique index audit_log_current_hash_idx on public.audit_log (current_hash);

create function public.set_audit_log_hash()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_hash text;
  hash_payload text;
begin
  perform pg_catalog.pg_advisory_xact_lock(73410921);

  select current_hash
    into previous_hash
    from public.audit_log
    order by id desc
    limit 1;

  new.prev_hash := previous_hash;
  hash_payload := pg_catalog.jsonb_build_object(
    'actor_id', new.actor_id,
    'action', new.action,
    'target_table', new.target_table,
    'target_id', new.target_id,
    'old_values', new.old_values,
    'new_values', new.new_values,
    'prev_hash', new.prev_hash,
    'created_at', new.created_at
  )::text;
  new.current_hash := pg_catalog.encode(
    extensions.digest(
      coalesce(new.prev_hash, '') || hash_payload,
      'sha256'
    ),
    'hex'
  );
  return new;
end;
$$;

create trigger audit_log_hash_chain
before insert on public.audit_log
for each row execute function public.set_audit_log_hash();

create trigger audit_log_append_only
before update or delete on public.audit_log
for each row execute function public.reject_audit_log_mutation();

alter table public.profiles enable row level security;
alter table public.pwp_records enable row level security;
alter table public.verification_runs enable row level security;
alter table public.audit_log enable row level security;

create policy "users can read their own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "owners and regulators can read pwp records"
on public.pwp_records for select to authenticated
using (
  exists (
    select 1
    from public.pwps
    where pwps.id = pwp_records.pwp_id
      and (
        pwps.owner_id = (select auth.uid())
        or (auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb')
      )
  )
);

create policy "users can read their own verification runs"
on public.verification_runs for select to authenticated
using (
  initiated_by = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb', 'ngt')
);

create policy "regulators can read audit log"
on public.audit_log for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb', 'ngt'));

revoke all on public.audit_log from public, anon, authenticated;
grant select on public.audit_log to authenticated;
grant select, insert on public.audit_log to service_role;
grant usage, select on sequence public.audit_log_id_seq to service_role;
revoke insert, update, delete, truncate on public.audit_log from authenticated;
revoke update, delete, truncate on public.audit_log from public, anon, service_role;
