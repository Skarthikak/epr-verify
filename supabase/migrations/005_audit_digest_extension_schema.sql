create or replace function public.set_audit_log_hash()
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
