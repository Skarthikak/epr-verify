do $$
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'public_certificates'
      and c.relkind = 'v'
  ) then
    execute 'alter view public.public_certificates set (security_invoker = true)';
    execute 'revoke all on table public.public_certificates from public, anon';
  end if;
end;
$$;
