begin;

alter table public.anomaly_scores enable row level security;
alter table public.api_rate_limits enable row level security;
alter table public.audit_log enable row level security;
alter table public.certificates enable row level security;
alter table public.ctos enable row level security;
alter table public.gstn_irn_cache enable row level security;
alter table public.network_anomalies enable row level security;
alter table public.pibos enable row level security;
alter table public.profiles enable row level security;
alter table public.pwp_records enable row level security;
alter table public.pwps enable row level security;
alter table public.transfer_records enable row level security;
alter table public.verification_runs enable row level security;

revoke all on table
  public.anomaly_scores,
  public.api_rate_limits,
  public.audit_log,
  public.certificates,
  public.ctos,
  public.gstn_irn_cache,
  public.network_anomalies,
  public.pibos,
  public.profiles,
  public.pwp_records,
  public.pwps,
  public.transfer_records,
  public.verification_runs
from public, anon, authenticated;

grant all on table public.api_rate_limits, public.gstn_irn_cache to service_role;

grant select on table
  public.anomaly_scores,
  public.audit_log,
  public.certificates,
  public.ctos,
  public.network_anomalies,
  public.pibos,
  public.profiles,
  public.pwp_records,
  public.pwps,
  public.transfer_records,
  public.verification_runs
to authenticated;

drop policy if exists "regulators can read PWP anomaly scores" on public.anomaly_scores;
create policy "regulators can read PWP anomaly scores"
on public.anomaly_scores for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb'));

drop policy if exists "pwp owner or regulator can read pwps" on public.pwps;
create policy "pwp owner or regulator can read pwps"
on public.pwps for select to authenticated
using (
  owner_id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb')
);

drop policy if exists "pibo owner or regulator can read pibos" on public.pibos;
create policy "pibo owner or regulator can read pibos"
on public.pibos for select to authenticated
using (
  owner_id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb')
);

drop policy if exists "pwp owner or regulator can read ctos" on public.ctos;
create policy "pwp owner or regulator can read ctos"
on public.ctos for select to authenticated
using (
  exists (
    select 1
    from public.pwps
    where pwps.id = ctos.pwp_id
      and (
        pwps.owner_id = (select auth.uid())
        or (auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb')
      )
  )
);

drop policy if exists "owners or regulators can read certificates" on public.certificates;
create policy "owners or regulators can read certificates"
on public.certificates for select to authenticated
using (
  exists (
    select 1
    from public.pibos
    where pibos.id = certificates.pibo_id
      and pibos.owner_id = (select auth.uid())
  )
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb', 'ngt')
);

drop policy if exists "owners and regulators can read pwp records" on public.pwp_records;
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

drop policy if exists "users can read their own profile" on public.profiles;
create policy "users can read their own profile"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'cpcb', 'spcb', 'ngt')
);

drop policy if exists "regulators can read audit log" on public.audit_log;
create policy "regulators can read audit log"
on public.audit_log for select to authenticated
using (
  (auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'ngt')
  or actor_id = (select auth.uid())
);

drop policy if exists "regulators can read network anomalies" on public.network_anomalies;
create policy "regulators can read network anomalies"
on public.network_anomalies for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb'));

drop policy if exists "regulators can read transfer records" on public.transfer_records;
create policy "regulators can read transfer records"
on public.transfer_records for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb'));

drop policy if exists "users can read their own verification runs" on public.verification_runs;
create policy "users can read their own verification runs"
on public.verification_runs for select to authenticated
using (
  initiated_by = (select auth.uid())
  or (auth.jwt() -> 'app_metadata' ->> 'role') in ('cpcb', 'spcb', 'ngt')
);

commit;
