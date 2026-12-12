# EPR Verify

Every plastic package in India will carry a QR code by law. We make that QR code mean something — for the consumer, for the regulator, and for the court.

[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20RLS-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-C5F74F)](https://orm.drizzle.team/)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-F38020?logo=cloudflare&logoColor=white)](https://pages.cloudflare.com/)
[![License](https://img.shields.io/badge/License-MIT%20%7C%20Proprietary-blue)](#open-core-licensing)

## 3-Layer Product Architecture

```mermaid
graph TD
    L1["Layer 1: Data Ingestion & Verification Engine"]
    L2["Layer 2: Immutable Compliance Ledger"]
    L3["Layer 3: Rule 11A Consumer QR & Public Trust"]

    L1 --> L2
    L2 --> L3

    L1 -->|CPCB, SPCB, GSTN, certificate records| CHECKS["Six automated checks"]
    CHECKS --> L2
    L3 --> QR["Public QR verification and resolution"]
```

## 6-Step Certificate Verification Pipeline

```mermaid
flowchart LR
    A["Input Cert ID"] --> B["Registry"]
    B --> C["PWP Status"]
    C --> D["SPCB CTO"]
    D --> E["GSTN"]
    E --> F["12-Mo Capacity"]
    F --> G["Duplicate Check"]
    G --> H["VERIFIED / FLAGGED"]
    H --> I["Append-Only Audit Log"]
```

The complete rule order is documented in [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

## Product Modules & Capabilities

| Module | Capability |
|---|---|
| [`/check`](src/app/check/page.tsx) | Certificate lookup and immediate verification result |
| [`/dashboard`](src/app/dashboard/page.tsx) | PIBO compliance ledger and role-scoped operational view |
| [`/qr/[id]`](src/app/qr/) | Rule 11A consumer resolution and public certificate trust page |
| [`/api/verify`](src/app/api/verify/route.ts) | Verification engine API for ordered automated checks |

## 6-Tier Role-Based Access Matrix

| Role | Certificate Status | PWP / CTO Records | PIBO Compliance Data | Audit Log | Public QR |
|---|---|---|---|---|---|
| **Public** | Limited public status | No | No | No | Read only |
| **PIBO** | Own certificates | Related PWP evidence, when authorized | Own data only | Own verification history | Resolution only |
| **PWP** | Own certificates | Own PWP and CTO records | Related PIBO relationships | Own verification history | Resolution only |
| **SPCB** | State-level certificates | State PWP / CTO records | State-level compliance view | State audit entries | Resolution only |
| **CPCB** | National certificate registry | PWP / CTO oversight | National compliance view | Full audit log | Resolution only |
| **NGT / Courts** | Evidence-backed certificate status | Submitted regulatory evidence | As admitted for proceedings | Evidentiary audit export | Resolution only |

## Tech Stack

| Area | Technology |
|---|---|
| Application | Next.js 15 (App Router, strict TypeScript) |
| UI | Tailwind CSS 4 + shadcn/ui |
| Data and Identity | Supabase (Postgres + Auth + RLS) |
| Database Access | Drizzle ORM |
| Validation | Zod |
| Commercial Hosting | Cloudflare Pages (`@cloudflare/next-on-pages`) |
| GSTIN Lookup | Licensed GSTN GSP wrapper API |

## Project Structure

```text
src/app/                   Next.js pages and API route handlers
src/components/            Shared UI components
src/lib/supabase/          Browser, server, and admin Supabase clients
src/lib/verify/            Six-check certificate verification definitions
src/lib/adapters/          Mock and real data adapters
src/lib/security/          Rate limiting, audit logging, and request handling
src/schemas/               Zod API schemas
src/types/                 Shared TypeScript types
src/lib/schema.ts          Drizzle PostgreSQL schema
supabase/migrations/       Supabase SQL migrations
supabase/tests/            Database security checks
.github/workflows/         CI workflows
supabase/migrations/       Database migrations
```

## Local Development

```bash
npm install
docker compose up -d postgres
npm run db:push
npm run db:secure-local
npm run dev
```

`.env.local` is git-ignored and contains local settings. Copy `.env.example` if
you need to recreate it; add Supabase URL and anon key for authentication.
Never put `SUPABASE_SERVICE_ROLE_KEY` in a `NEXT_PUBLIC_` variable. The local
Postgres compose password is for development only.

The Supabase migration adds the requested compliance tables, RLS policies,
append-only audit permissions, and a database-generated SHA-256 hash chain.
For local Postgres, `npm run db:secure-local` installs the audit hash and
mutation-blocking triggers after Drizzle creates the schema.

The API allows browser origins matching `APP_ORIGIN` only. Verification is
limited to 10 requests/minute per IP and auth routes to 30. Production rate
limits use the shared Postgres database; local development uses an in-process
fallback. Unexpected API errors return a generic message, with details logged
server-side.

## Documentation Index

- [Build Specification](docs/SPEC.md)
- [Verification Methodology](docs/METHODOLOGY.md)
- [Business & GTM Playbook](docs/STRATEGY.md)

## Open-Core Licensing

| Public | Proprietary |
|---|---|
| Public Next.js application | Verification scoring and weighting |
| Database schema and migrations | Anomaly detection rules |
| Documentation and methodology | Risk-classification logic |
| MIT license | Proprietary license and private deployment |
