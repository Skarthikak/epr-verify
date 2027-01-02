# EPR Verify — Consolidated Enterprise Build

Branch: feature/epr-enterprise-upgrade

This is the implementation contract for the consolidated product, not a claim of regulatory certification or production readiness.

## Product modules

1. PIBO due diligence: tenant profile, identity/GSTIN evidence, stream obligations, annual targets and compliance gaps.
2. Processor/PWP due diligence: registration identity, stream authorization, facility, capacity, applicable consent/CTO, validity and inspection evidence.
3. Certificate verification: saved certificate lookup, provenance, expiry, duplicate/capacity checks, source corroboration, immutable history and QR audit view.
4. Registry and transfer reconciliation: versioned source snapshots; official portal transfer references remain distinct from internal ledger observations.
5. Multi-stream rules: independent rule packs for Plastic, E-Waste, Battery, Tyres and Used Oil. Enable a rule only when its regulator source and effective date are recorded.
6. Operations evidence: weighbridge capture, custody hand-offs, processing proofs and facility/device authorization.
7. Smart-Escrow hand-off: evidence-gated settlement instructions to a licensed provider. EPR Verify does not hold customer funds.
8. AI-assisted review: extraction and anomaly signals are advisory; retain source, model/version, confidence and human review. AI never upgrades missing evidence to verified.
9. Enterprise governance: tenant-scoped access, append-only evidence, role separation, audit trails, retention, export and monitoring.

## Evidence and verdict contract

- VERIFIED requires current, authoritative, corroborated evidence for every required check.
- FLAGGED means a material contradiction, failed check or expired required evidence exists.
- PENDING means evidence is absent or awaiting authorized review.
- UNAVAILABLE means a required source cannot currently be reached or evaluated.

A registry snapshot, uploaded PDF, internal transfer ledger, QR code, IoT reading or AI classification is not independently proof of statutory compliance. Existing public API verdicts remain backward-compatible while enterprise evidence is integrated.

## Data and trust boundaries

- Registry snapshots are immutable, content-hashed observations with source URL, reference and capture time.
- Evidence corrections are superseding records, not destructive edits.
- Transfer records preserve originating system. An internal ledger is never labelled an official CPCB/EPRETP transfer.
- Offline ingestion requires an authorized device key, Ed25519 signature, payload SHA-256, clock-skew checks and unique event ID. Verify before persistence and enforce tenant/device ownership in the same transaction.
- Tenant creation and membership administration are privileged control-plane actions. Tenant membership grants read access; role-specific policies govern manual evidence and settlement-intent creation.
- Registry snapshots, certificate evidence, transfer observations, offline events and processing proofs are append-only. Tenant users cannot change device authorization or settlement state.
- Processing yield tolerances must be stream-specific and effective-dated; a universal ratio must not be applied across waste streams.
- Settlement intents are not payment execution. Provider integration, webhook signature validation, reconciliation and legal/commercial approval are prerequisites.

## Regulatory adapter boundaries

Every stream adapter must retain regulator/portal name, jurisdiction, source URL/reference, rule version/effective date, retrieval time, payload hash and supported/unsupported operations.

Do not assume plastic rules or EPRETP transfer semantics apply to every stream. Do not bypass portal authentication or controls. If official integration is unavailable, return pending/unavailable rather than simulate a live result.

## Deployment and acceptance gates

Before production approval:
- migrations 010 and 011 apply cleanly to production-like Supabase/Postgres and forward recovery is rehearsed;
- RLS negative tests prove cross-tenant reads/writes are denied for every table and role;
- tenant lifecycle, membership revocation and privileged control-plane operations are tested;
- saved certificate lookup covers found, missing, stale, expired, revoked, contradictory and unavailable cases;
- each stream has regulator-reviewed fixtures and effective-date tests;
- duplicate offline replay, invalid signature, revoked device, payload tampering and clock skew are rejected;
- transfer reconciliation distinguishes official references from internal ledger entries;
- settlement provider sandbox tests cover signed callbacks, duplicate callbacks, reversals and reconciliation;
- monitoring, alerts, backups, restore drills, retention and incident runbooks are complete;
- accessibility, performance, security scans and full build/typecheck/test suites pass.

## Current implementation status

- Foundation: shared evidence contract, offline-event cryptographic validation helper, additive tenant-scoped database foundation and role-specific RLS hardening.
- Public certificate lookup: individual API evidence checks are displayed on the QR verification page; fetch state resets when the certificate changes.
- Not yet integrated: enterprise tables are not wired into every existing verification workflow; live CPCB/SPCB integrations, payment-provider custody, validated stream rule packs and device ingestion remain outstanding.
- Validation: repository build, typecheck, unit/integration tests and migration execution have not been run in this environment. No production certification is claimed.

Track completion with docs/SECURITY_ACCEPTANCE.md. Do not mark a gate complete without evidence.
