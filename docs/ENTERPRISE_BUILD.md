# EPR Verify — Consolidated Enterprise Build

**Branch:** `feature/epr-enterprise-upgrade`  
**Build intent:** one product surface for multi-stream EPR due diligence, evidence, operational proof and governed settlement hand-off.

This document is the implementation contract for the consolidated build. It is not a claim of regulatory certification or production readiness.

## Product modules

1. **PIBO due diligence** — tenant profile, GSTIN/identity evidence, stream obligations, annual targets and compliance gaps.
2. **Processor/PWP due diligence** — registration identity, stream authorization, facility, capacity, state consent/CTO where applicable, validity and inspection evidence.
3. **Certificate verification** — saved certificate recovery, evidence provenance, expiry, duplicate/capacity checks, source corroboration, immutable verification history and QR audit view.
4. **Registry and transfer reconciliation** — versioned source snapshots; official portal transfer references kept distinct from internal ledger observations.
5. **Multi-stream rules** — independent rule packs for Plastic, E-Waste, Battery, Tyres and Used Oil. A rule is enabled only when its applicable regulator source and effective date have been recorded.
6. **Operations evidence** — weighbridge capture, custody hand-offs, processing proofs and facility/device authorization.
7. **Smart-Escrow integration** — milestone and evidence eligibility plus settlement instructions to a licensed payment/escrow provider. EPR Verify does not hold customer funds.
8. **AI-assisted review** — extraction and anomaly signals are advisory. Every result retains source, model/version, confidence and human review; AI never upgrades missing evidence to verified.
9. **Enterprise governance** — tenant-scoped access, append-only evidence, role separation, audit trails, retention, export and operational monitoring.

## Evidence and verdict contract

- `VERIFIED`: every required check has current, authoritative, corroborated evidence.
- `FLAGGED`: a material contradiction, failed check or expired required evidence exists.
- `PENDING`: evidence is absent or awaiting an authorized review.
- `UNAVAILABLE`: a required source cannot currently be reached or evaluated.

A registry snapshot, an uploaded PDF, an internal transfer ledger, a QR code, an IoT reading or an AI classification is not independently proof of statutory compliance. The existing public API verdicts remain backward-compatible; enterprise evidence is additive until a reviewed API migration is approved.

## Data and trust boundaries

- Registry snapshots are immutable, content-hashed observations with source URL, source reference and capture time.
- Evidence corrections are superseding records, not destructive edits.
- Transfer status records the originating system. An internal ledger is never labelled an official CPCB/EPRETP transfer.
- Offline event ingestion requires an authorized device key, Ed25519 signature, payload SHA-256, clock-skew checks and a database uniqueness constraint on event ID. The application must verify the signature before persistence and enforce tenant/device ownership in the same transaction.
- The SQL migration adds tenant-scoped tables and RLS. Tenant creation and membership administration remain privileged control-plane actions; no self-service membership escalation is exposed.
- Settlement intents are not payment execution. A provider integration, webhook signature validation, reconciliation and legal/commercial approval are prerequisites.

## Regulatory adapter boundaries

Each stream adapter must carry:
- regulator/portal name and jurisdiction;
- source URL and reference identifier;
- applicable rule/guideline version and effective date;
- retrieval time and source payload hash;
- supported operation and explicit unsupported operations.

Do not assume plastic rules or EPRETP transfer semantics apply to every waste stream. Do not scrape behind authentication or bypass portal controls. If an official integration is unavailable, return pending/unavailable rather than simulate a live result.

## Deployment and acceptance gates

The branch is not production-ready until all of the following are demonstrated in CI and a controlled staging environment:

- migration applies cleanly to a production-like Supabase/Postgres database and rollback/forward recovery is rehearsed;
- RLS negative tests prove cross-tenant reads and writes are denied for every new table;
- tenant lifecycle, membership revocation and privileged control-plane operations are tested;
- certificate lookup tests cover found, missing, stale, expired, revoked, contradictory and unavailable source cases;
- each stream has regulator-reviewed rule fixtures and effective-date tests;
- duplicate offline event replay, invalid signature, revoked device, payload tampering and clock skew are rejected;
- transfer reconciliation distinguishes official references from internal ledger entries;
- settlement provider sandbox tests cover signed callbacks, duplicate callbacks, reversals and reconciliation;
- observability, alerting, backups, restore drills, data retention and incident runbooks are complete;
- accessibility, performance, dependency/security scans and full build/typecheck/test suites pass.

## Current implementation status

This branch adds the first shared evidence contract, offline-event cryptographic validation helper, and additive tenant-scoped database foundation. It does **not** yet wire every module into user-facing routes, nor does it establish live CPCB/SPCB integrations, payment-provider custody, validated stream rule packs, or production CI evidence. Those are explicit follow-on integration and acceptance tasks, not completed claims.
