-- Restrict tenant writes and make evidence records append-only.
begin;

create or replace function public.epr_has_tenant_role(p_tenant_id uuid, p_roles text[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.epr_tenant_memberships m
    join public.epr_tenants t on t.id = m.tenant_id
    where m.tenant_id = p_tenant_id
      and m.user_id = (select auth.uid())
      and m.status = 'active' and t.status = 'active'
      and m.role = any(p_roles)
  );
$$;
revoke all on function public.epr_has_tenant_role(uuid, text[]) from public;
grant execute on function public.epr_has_tenant_role(uuid, text[]) to authenticated;

drop policy if exists epr_registry_snapshots_tenant_access on public.epr_registry_snapshots;
drop policy if exists epr_certificate_evidence_tenant_access on public.epr_certificate_evidence;
drop policy if exists epr_certificate_transfers_tenant_access on public.epr_certificate_transfers;
drop policy if exists epr_device_registry_tenant_access on public.epr_device_registry;
drop policy if exists epr_offline_events_tenant_access on public.epr_offline_events;
drop policy if exists epr_processing_proofs_tenant_access on public.epr_processing_proofs;
drop policy if exists epr_settlement_intents_tenant_access on public.epr_settlement_intents;

create policy epr_registry_snapshots_read on public.epr_registry_snapshots for select to authenticated using (public.epr_has_tenant_access(tenant_id));
create policy epr_certificate_evidence_read on public.epr_certificate_evidence for select to authenticated using (public.epr_has_tenant_access(tenant_id));
create policy epr_certificate_transfers_read on public.epr_certificate_transfers for select to authenticated using (public.epr_has_tenant_access(tenant_id));
create policy epr_device_registry_read on public.epr_device_registry for select to authenticated using (public.epr_has_tenant_access(tenant_id));
create policy epr_offline_events_read on public.epr_offline_events for select to authenticated using (public.epr_has_tenant_access(tenant_id));
create policy epr_processing_proofs_read on public.epr_processing_proofs for select to authenticated using (public.epr_has_tenant_access(tenant_id));
create policy epr_settlement_intents_read on public.epr_settlement_intents for select to authenticated using (public.epr_has_tenant_access(tenant_id));

create policy epr_certificate_evidence_insert on public.epr_certificate_evidence
for insert to authenticated with check (
  public.epr_has_tenant_role(tenant_id, array['owner','admin','compliance','operator']::text[])
);
create policy epr_settlement_intents_insert on public.epr_settlement_intents
for insert to authenticated with check (
  public.epr_has_tenant_role(tenant_id, array['owner','admin','compliance']::text[])
);

revoke all on public.epr_registry_snapshots, public.epr_certificate_evidence,
  public.epr_certificate_transfers, public.epr_device_registry,
  public.epr_offline_events, public.epr_processing_proofs,
  public.epr_settlement_intents from authenticated;
grant select on public.epr_registry_snapshots, public.epr_certificate_evidence,
  public.epr_certificate_transfers, public.epr_device_registry,
  public.epr_offline_events, public.epr_processing_proofs,
  public.epr_settlement_intents to authenticated;
grant insert on public.epr_certificate_evidence, public.epr_settlement_intents to authenticated;

create or replace function public.epr_reject_append_only_mutation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'EPR evidence is append-only; insert a superseding record' using errcode = '55000';
end;
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'epr_registry_snapshots', 'epr_certificate_evidence',
    'epr_certificate_transfers', 'epr_offline_events',
    'epr_processing_proofs'
  ] loop
    execute format('drop trigger if exists %I on public.%I', table_name || '_immutable', table_name);
    execute format(
      'create trigger %I before update or delete on public.%I for each row execute function public.epr_reject_append_only_mutation()',
      table_name || '_immutable', table_name
    );
  end loop;
end $$;

-- A universal yield ratio is not valid across different waste streams.
do $$
declare constraint_name text;
begin
  for constraint_name in
    select conname from pg_constraint
    where conrelid = 'public.epr_processing_proofs'::regclass
      and contype = 'c'
      and position('1.25' in pg_get_constraintdef(oid)) > 0
  loop
    execute format('alter table public.epr_processing_proofs drop constraint %I', constraint_name);
  end loop;
end $$;

revoke update, delete on public.epr_device_registry, public.epr_settlement_intents from authenticated;
commit;
