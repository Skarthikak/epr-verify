-- Enterprise EPR foundation: tenant-scoped evidence, device events and
-- reconciliation intents. Additive only; no existing production rows are
-- rewritten. Settlement intents are records, not custody of money.
begin;

create table if not exists public.epr_tenants (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null check (length(trim(legal_name)) between 2 and 256),
  gstin text,
  status text not null default 'active'
    check (status in ('active', 'suspended', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.epr_tenant_memberships (
  tenant_id uuid not null references public.epr_tenants(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role text not null check (role in ('owner', 'admin', 'compliance', 'auditor', 'operator', 'viewer')),
  status text not null default 'active' check (status in ('active', 'suspended', 'revoked')),
  created_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);
create index if not exists epr_tenant_memberships_user_idx
  on public.epr_tenant_memberships(user_id, status);

create or replace function public.epr_has_tenant_access(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.epr_tenant_memberships membership
    join public.epr_tenants tenant on tenant.id = membership.tenant_id
    where membership.tenant_id = p_tenant_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and tenant.status = 'active'
  );
$$;
revoke all on function public.epr_has_tenant_access(uuid) from public;
grant execute on function public.epr_has_tenant_access(uuid) to authenticated;

create table if not exists public.epr_registry_snapshots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.epr_tenants(id) on delete restrict,
  stream text not null check (stream in ('plastic', 'e_waste', 'battery', 'tyres', 'used_oil')),
  subject_type text not null check (subject_type in ('pibo', 'processor', 'certificate')),
  subject_ref text not null,
  source_name text not null,
  source_url text not null,
  source_reference text,
  captured_at timestamptz not null,
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  authority text not null check (authority in ('official_portal', 'regulator_document', 'authorized_partner', 'operator_submission')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (tenant_id, source_name, subject_type, subject_ref, content_sha256)
);
create index if not exists epr_registry_snapshots_subject_idx
  on public.epr_registry_snapshots(tenant_id, stream, subject_type, subject_ref, captured_at desc);

create table if not exists public.epr_certificate_evidence (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.epr_tenants(id) on delete restrict,
  stream text not null check (stream in ('plastic', 'e_waste', 'battery', 'tyres', 'used_oil')),
  certificate_ref text not null,
  evidence_key text not null,
  state text not null check (state in ('verified', 'failed', 'pending', 'unavailable', 'not_applicable')),
  authority text not null check (authority in ('official_portal', 'regulator_document', 'authorized_partner', 'operator_submission', 'derived_signal')),
  source_name text not null,
  source_url text,
  source_reference text,
  observed_at timestamptz not null,
  valid_until timestamptz,
  content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[a-f0-9]{64}$'),
  reviewer_id uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists epr_certificate_evidence_lookup_idx
  on public.epr_certificate_evidence(tenant_id, stream, certificate_ref, evidence_key, observed_at desc);

create table if not exists public.epr_certificate_transfers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.epr_tenants(id) on delete restrict,
  stream text not null check (stream in ('plastic', 'e_waste', 'battery', 'tyres', 'used_oil')),
  certificate_ref text not null,
  transfer_ref text,
  source text not null check (source in ('official_portal', 'epr_etp', 'operator_ledger', 'partner_feed')),
  source_url text,
  quantity_kg numeric(18,3) not null check (quantity_kg > 0),
  from_party_ref text,
  to_party_ref text,
  transfer_status text not null check (transfer_status in ('observed', 'matched', 'mismatched', 'pending', 'rejected')),
  occurred_at timestamptz not null,
  source_payload_sha256 text not null check (source_payload_sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index if not exists epr_certificate_transfers_lookup_idx
  on public.epr_certificate_transfers(tenant_id, stream, certificate_ref, occurred_at desc);

create table if not exists public.epr_device_registry (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.epr_tenants(id) on delete restrict,
  device_ref text not null,
  facility_ref text not null,
  public_key_id text not null,
  public_key_base64url text not null,
  algorithm text not null default 'Ed25519' check (algorithm = 'Ed25519'),
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  authorized_from timestamptz not null default now(),
  authorized_until timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, device_ref, public_key_id)
);

create table if not exists public.epr_offline_events (
  event_id uuid primary key,
  tenant_id uuid not null references public.epr_tenants(id) on delete restrict,
  device_id uuid not null references public.epr_device_registry(id) on delete restrict,
  event_type text not null check (event_type in ('weighbridge.capture', 'custody.handover', 'processing.complete')),
  captured_at timestamptz not null,
  received_at timestamptz not null default now(),
  payload jsonb not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  signature_base64url text not null,
  key_id text not null,
  validation_status text not null check (validation_status in ('accepted', 'rejected', 'quarantined')),
  validation_reason text,
  created_at timestamptz not null default now()
);
create index if not exists epr_offline_events_tenant_time_idx
  on public.epr_offline_events(tenant_id, received_at desc);

create table if not exists public.epr_processing_proofs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.epr_tenants(id) on delete restrict,
  stream text not null check (stream in ('plastic', 'e_waste', 'battery', 'tyres', 'used_oil')),
  facility_ref text not null,
  input_quantity_kg numeric(18,3) not null check (input_quantity_kg >= 0),
  output_quantity_kg numeric(18,3) not null check (output_quantity_kg >= 0),
  process_code text not null,
  proof_ref text not null,
  evidence_sha256 text not null check (evidence_sha256 ~ '^[a-f0-9]{64}$'),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  check (output_quantity_kg <= input_quantity_kg * 1.25)
);

create table if not exists public.epr_settlement_intents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.epr_tenants(id) on delete restrict,
  stream text not null check (stream in ('plastic', 'e_waste', 'battery', 'tyres', 'used_oil')),
  contract_ref text not null,
  milestone_ref text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  currency char(3) not null,
  status text not null default 'pending_evidence'
    check (status in ('pending_evidence', 'eligible_for_provider', 'provider_submitted', 'settled', 'rejected', 'cancelled')),
  provider_ref text,
  evidence_bundle_sha256 text check (evidence_bundle_sha256 is null or evidence_bundle_sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, contract_ref, milestone_ref)
);

-- Every enterprise table is tenant-RLS protected and inaccessible to anon.
do $$
declare table_name text;
begin
  foreach table_name in array array[
    'epr_tenants',
    'epr_tenant_memberships',
    'epr_registry_snapshots',
    'epr_certificate_evidence',
    'epr_certificate_transfers',
    'epr_device_registry',
    'epr_offline_events',
    'epr_processing_proofs',
    'epr_settlement_intents'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from public, anon, authenticated', table_name);
  end loop;
end $$;

grant select on public.epr_tenants, public.epr_tenant_memberships to authenticated;
grant select, insert, update on
  public.epr_registry_snapshots,
  public.epr_certificate_evidence,
  public.epr_certificate_transfers,
  public.epr_device_registry,
  public.epr_offline_events,
  public.epr_processing_proofs,
  public.epr_settlement_intents
to authenticated;
grant all on
  public.epr_tenants,
  public.epr_tenant_memberships,
  public.epr_registry_snapshots,
  public.epr_certificate_evidence,
  public.epr_certificate_transfers,
  public.epr_device_registry,
  public.epr_offline_events,
  public.epr_processing_proofs,
  public.epr_settlement_intents
to service_role;

create policy epr_tenant_members_read on public.epr_tenants
  for select to authenticated using (public.epr_has_tenant_access(id));
create policy epr_membership_read on public.epr_tenant_memberships
  for select to authenticated using (public.epr_has_tenant_access(tenant_id));

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'epr_registry_snapshots',
    'epr_certificate_evidence',
    'epr_certificate_transfers',
    'epr_device_registry',
    'epr_offline_events',
    'epr_processing_proofs',
    'epr_settlement_intents'
  ] loop
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.epr_has_tenant_access(tenant_id)) with check (public.epr_has_tenant_access(tenant_id))',
      table_name || '_tenant_access',
      table_name
    );
  end loop;
end $$;

-- Evidence and device event records are append-only. Corrections are new rows.
create or replace function public.epr_reject_evidence_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'EPR evidence is append-only; insert a superseding record'
    using errcode = '55000';
end;
$$;

drop trigger if exists epr_certificate_evidence_immutable on public.epr_certificate_evidence;
create trigger epr_certificate_evidence_immutable
  before update or delete on public.epr_certificate_evidence
  for each row execute function public.epr_reject_evidence_mutation();

drop trigger if exists epr_offline_events_immutable on public.epr_offline_events;
create trigger epr_offline_events_immutable
  before update or delete on public.epr_offline_events
  for each row execute function public.epr_reject_evidence_mutation();

commit;
