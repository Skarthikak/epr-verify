create extension if not exists pgcrypto;

create or replace function public.set_audit_log_hash()
returns trigger
language plpgsql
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
    public.digest(coalesce(new.prev_hash, '') || hash_payload, 'sha256'),
    'hex'
  );
  return new;
end;
$$;

create or replace function public.reject_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only';
end;
$$;

drop trigger if exists audit_log_hash_chain on public.audit_log;
drop trigger if exists audit_log_append_only on public.audit_log;

create trigger audit_log_hash_chain
before insert on public.audit_log
for each row execute function public.set_audit_log_hash();

create trigger audit_log_append_only
before update or delete on public.audit_log
for each row execute function public.reject_audit_log_mutation();

revoke update, delete, truncate on public.audit_log from public;
