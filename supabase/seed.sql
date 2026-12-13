-- Synthetic local-only certificate fixture; not a real CPCB certificate.
insert into public.pwps (
  id, name, gstin, registered_capacity, status, cto_expiry, address, registered_at
) values (
  'a1000000-0000-4000-8000-000000000001',
  'Central Warehousing Corporation (EPR Verify local fixture)',
  '33AAACC1206D1ZN',
  100000,
  'ACTIVE',
  '2027-12-31',
  'Saidapet, Chennai, Tamil Nadu 600015',
  '2017-07-01T00:00:00Z'
)
on conflict (id) do update set
  name = excluded.name,
  gstin = excluded.gstin,
  registered_capacity = excluded.registered_capacity,
  status = excluded.status,
  cto_expiry = excluded.cto_expiry,
  address = excluded.address,
  registered_at = excluded.registered_at;

insert into public.pibos (
  id, name, gstin, annual_target, credits_held, status, annual_plastic_usage_kg
) values (
  'a2000000-0000-4000-8000-000000000001',
  'EPR Verify Local Test PIBO',
  '00AAAAA0000A1ZT',
  1000,
  0,
  'ACTIVE',
  10000
)
on conflict (id) do update set
  name = excluded.name,
  gstin = excluded.gstin,
  annual_target = excluded.annual_target,
  credits_held = excluded.credits_held,
  status = excluded.status,
  annual_plastic_usage_kg = excluded.annual_plastic_usage_kg;

insert into public.pwp_records (
  pwp_id, registered_capacity_kg, state, spcb_cert_no, valid_until, inspection_date
) values (
  'a1000000-0000-4000-8000-000000000001',
  100000000,
  'Tamil Nadu',
  'TEST-CTO-001',
  '2027-12-31',
  '2026-10-01'
)
on conflict (pwp_id) do update set
  registered_capacity_kg = excluded.registered_capacity_kg,
  state = excluded.state,
  spcb_cert_no = excluded.spcb_cert_no,
  valid_until = excluded.valid_until,
  inspection_date = excluded.inspection_date;

insert into public.ctos (
  id, pwp_id, number, issue_date, expiry_date, status, total_intake_kg,
  source_state, issuing_body
) values (
  'a3000000-0000-4000-8000-000000000001',
  'a1000000-0000-4000-8000-000000000001',
  'TEST-CTO-001',
  '2025-01-01',
  '2027-12-31',
  'ACTIVE',
  5000000,
  'Tamil Nadu',
  'TNPCB'
)
on conflict (id) do update set
  issue_date = excluded.issue_date,
  expiry_date = excluded.expiry_date,
  status = excluded.status,
  total_intake_kg = excluded.total_intake_kg,
  source_state = excluded.source_state,
  issuing_body = excluded.issuing_body;

insert into public.certificates (
  cert_id, pwp_id, pibo_id, status, issue_date, expiry_date, quantity_kg,
  category, recycled_content, certificate_address
) values (
  'TEST-001',
  'a1000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'active',
  '2026-10-01T00:00:00Z',
  '2027-10-01T00:00:00Z',
  1000,
  'local-test-fixture',
  30,
  'Saidapet, Chennai, Tamil Nadu 600015'
)
on conflict (cert_id) do update set
  pwp_id = excluded.pwp_id,
  pibo_id = excluded.pibo_id,
  status = excluded.status,
  issue_date = excluded.issue_date,
  expiry_date = excluded.expiry_date,
  quantity_kg = excluded.quantity_kg,
  category = excluded.category,
  recycled_content = excluded.recycled_content,
  certificate_address = excluded.certificate_address;

insert into public.certificates (
  cert_id, pwp_id, pibo_id, status, issue_date, expiry_date, quantity_kg,
  category, recycled_content, certificate_address
) values
  ('TEST-002',
   'a1000000-0000-4000-8000-000000000001',
   'a2000000-0000-4000-8000-000000000001',
   'active', '2026-10-02T00:00:00Z', '2027-10-02T00:00:00Z',
   2000, 'local-test-fixture', 35,
   'Saidapet, Chennai, Tamil Nadu 600015'),
  ('TEST-003',
   'a1000000-0000-4000-8000-000000000001',
   'a2000000-0000-4000-8000-000000000001',
   'active', '2026-10-03T00:00:00Z', '2027-10-03T00:00:00Z',
   3000, 'local-test-fixture', 40,
   'Saidapet, Chennai, Tamil Nadu 600015'),
  ('TEST-004',
   'a1000000-0000-4000-8000-000000000001',
   'a2000000-0000-4000-8000-000000000001',
   'active', '2026-10-04T00:00:00Z', '2027-10-04T00:00:00Z',
   150000000, 'local-test-fixture', 20,
   'Saidapet, Chennai, Tamil Nadu 600015')
on conflict (cert_id) do update set
  pwp_id = excluded.pwp_id,
  pibo_id = excluded.pibo_id,
  status = excluded.status,
  issue_date = excluded.issue_date,
  expiry_date = excluded.expiry_date,
  quantity_kg = excluded.quantity_kg,
  category = excluded.category,
  recycled_content = excluded.recycled_content,
  certificate_address = excluded.certificate_address;
