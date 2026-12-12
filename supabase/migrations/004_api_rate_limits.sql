create table if not exists public.api_rate_limits (
  key varchar(64) primary key,
  window_started_at timestamptz not null,
  count integer not null default 1 check (count > 0)
);

alter table public.api_rate_limits enable row level security;
revoke all on table public.api_rate_limits from public, anon, authenticated;
