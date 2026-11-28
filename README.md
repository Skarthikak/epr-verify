# EPR Verify

**The living compliance ledger and Rule 11A QR verification infrastructure for India's plastic waste EPR ecosystem.**

## The Problem

Plastic Waste EPR certificate systems face persistent trust gaps: fake or duplicated certificates can circulate, regulatory portals remain vulnerable to inconsistent or incomplete records, and compliance review is often desk-based rather than independently and continuously verified. Beginning in 2026, the PWM framework's independent auditor mandate increases the need for reliable evidence, transparent verification, and tamper-evident audit trails.

EPR Verify addresses these gaps by combining automated data checks, an append-only compliance ledger, and public QR-based certificate verification.

## 3-Layer Architecture

```text
+---------------------------------------------------------------------+
| LAYER 1                                                            |
| Data Ingestion & Verification Engine                               |
| - CPCB / SPCB / GSTN records                                       |
| - Certificate, PWP, CTO, GSTIN, capacity, and duplicate checks     |
+-------------------------------+-------------------------------------+
                                |
                                v
+---------------------------------------------------------------------+
| LAYER 2                                                            |
| Immutable Compliance Ledger                                        |
| - Append-only audit_log                                            |
| - 8-year record retention                                          |
+-------------------------------+-------------------------------------+
                                |
                                v
+---------------------------------------------------------------------+
| LAYER 3                                                            |
| Rule 11A Consumer QR & Public Trust                                |
| - Public verification page                                         |
| - QR-backed certificate status                                     |
| - Traceable, read-only compliance information                      |
+---------------------------------------------------------------------+
```

## Tech Stack

| Area | Technology |
|---|---|
| Application | Next.js 16 (App Router, TypeScript) |
| UI | Tailwind CSS 4 + shadcn/ui |
| Data and Identity | Supabase (Postgres + Auth + RLS) |
| Database Access | Drizzle ORM |
| Validation | Zod |
| Commercial Hosting | Cloudflare Pages |
| GSTIN Lookup | GSTN via GSP wrapper |

## Repository Structure

```text
src/app/check/
src/app/dashboard/
src/app/qr/[id]/
src/app/api/verify/
src/lib/verify.ts
docs/METHODOLOGY.md
supabase/migrations/
```

## Quick Start

```bash
npm install
cp .env.example .env.local
npx drizzle-kit push
npm run dev
```

The verification application should then be available on the local Next.js development URL.

## Verification and Records

The automated methodology is documented in [docs/METHODOLOGY.md](docs/METHODOLOGY.md). It defines the ordered registry, authorization, CTO, GSTIN, capacity, and duplicate checks, together with record-retention and audit-log requirements.

## Visibility & License

- **MIT:** Public application, database schema, and documentation.
- **Proprietary:** Verification scoring, anomaly rules, and risk-classification logic.
