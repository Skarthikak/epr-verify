begin;

do $$
declare
  inserted_id bigint;
  mutation_blocked boolean := false;
begin
  if has_table_privilege('authenticated', 'public.audit_log', 'UPDATE')
    or has_table_privilege('authenticated', 'public.audit_log', 'DELETE')
    or has_table_privilege('authenticated', 'public.audit_log', 'TRUNCATE') then
    raise exception 'authenticated must not mutate audit_log';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_trigger
    where tgrelid = 'public.audit_log'::regclass
      and tgname = 'audit_log_hash_chain'
      and not tgisinternal
  ) or not exists (
    select 1
    from pg_catalog.pg_trigger
    where tgrelid = 'public.audit_log'::regclass
      and tgname = 'audit_log_append_only'
      and not tgisinternal
  ) then
    raise exception 'audit_log integrity triggers are missing';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_class
    where oid = 'public.profiles'::regclass
      and relrowsecurity
  ) or not exists (
    select 1
    from pg_catalog.pg_class
    where oid = 'public.pwp_records'::regclass
      and relrowsecurity
  ) or not exists (
    select 1
    from pg_catalog.pg_class
    where oid = 'public.verification_runs'::regclass
      and relrowsecurity
  ) or not exists (
    select 1
    from pg_catalog.pg_class
    where oid = 'public.audit_log'::regclass
      and relrowsecurity
  ) then
    raise exception 'RLS must be enabled on protected tables';
  end if;

  insert into public.audit_log (
    action,
    target_table,
    target_id,
    current_hash
  )
  values ('security_test', 'audit_log', 'security-test', '')
  returning id into inserted_id;

  begin
    update public.audit_log
      set action = 'tampered'
      where id = inserted_id;
  exception when others then
    mutation_blocked := true;
  end;
  if not mutation_blocked then
    raise exception 'audit_log updates must be rejected';
  end if;

  mutation_blocked := false;
  begin
    delete from public.audit_log where id = inserted_id;
  exception when others then
    mutation_blocked := true;
  end;
  if not mutation_blocked then
    raise exception 'audit_log deletes must be rejected';
  end if;

  if not exists (
    select 1
    from public.audit_log
    where id = inserted_id
      and length(current_hash) = 64
      and current_hash = encode(
        digest(
          coalesce(prev_hash, '') ||
          jsonb_build_object(
            'actor_id', actor_id,
            'action', action,
            'target_table', target_table,
            'target_id', target_id,
            'old_values', old_values,
            'new_values', new_values,
            'prev_hash', prev_hash,
            'created_at', created_at
          )::text,
          'sha256'
        ),
        'hex'
      )
  ) then
    raise exception 'audit_log hash is invalid';
  end if;
end;
$$;

rollback;
