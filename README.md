---

# EPR Verify

**Open an EPR QR link or certificate ID. Get a clear verdict—VERIFIED,
FLAGGED, or UNAVAILABLE—based on the records this deployment can access.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black.svg)](https://nextjs.org/)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-blue.svg)](https://www.typescriptlang.org/)
[![Tests: 22 passing](https://img.shields.io/badge/Tests-22%20passing-green.svg)](#deep-dive)
[![Live Demo](https://img.shields.io/badge/Live-Demo-brightgreen.svg)](https://epr-verify.vercel.app)

> **Live demo:** [epr-verify.vercel.app](https://epr-verify.vercel.app) ·
> [Try a certificate check](https://epr-verify.vercel.app/check)

## 30 Seconds

India's plastic-packaging EPR system relies on certificates to record recycling
obligations and claims. A QR code can point to a certificate—but it cannot, by
itself, establish that the certificate is valid or that recycling took place.

EPR Verify checks a certificate against the records and evidence configured for
the deployment, then returns **VERIFIED**, **FLAGGED**, or **UNAVAILABLE**.
Reviewers can see the reason and the checks that ran instead of relying on the
QR code alone.

| Review question | What EPR Verify checks |
|---|---|
| Does the certificate resolve? | Certificate record and duplicate ID |
| Is the processor eligible? | Registration, consent-to-operate status, and GSTIN |
| Does the claim fit the available records? | Issued quantity against registered capacity |
| Are there signs that need investigation? | Seven additional consistency, capacity, behavioral, transfer, invoice, and CTO signals |
| Can the review be traced? | Recorded verification events and hash-linked audit entries |

**Try the demo:** the sample IDs `CPCB-PUB-TN-50000` and
`CPCB-PUB-TN-556` demonstrate a passing example and a capacity flag. These are
demo fixtures, not live CPCB certificate lookups.

## The EPR Verify Seal

```text
       .----------------------.
      /       EPR VERIFY       \
     |                          |
     |       [ VERIFIED ]       |
     |                          |
     |    Checks:  available    |
     |    Record:  reviewed     |
      \________________________/
```

The seal is a product illustration, not an official CPCB mark or proof of
physical recycling. A **VERIFIED** result means the required checks passed
against the configured data; it is not a regulator's endorsement.

## How It Works

```mermaid
flowchart LR
  A[Certificate QR link or ID] --> B[Verification service]
  B --> C[Configured certificate and processor records]
  C --> D[6 core checks]
  D --> E[7 advanced evidence signals]
  E --> F{Result}
  F -->|Checks pass| G[VERIFIED]
  F -->|A check fails| H[FLAGGED with reason]
  F -->|Evidence unavailable| I[UNAVAILABLE]
  B --> J[Recorded verification and audit trail]
  K[GSTIN provider] --> D
  L[Invoice, transfer, CTO and behavioral evidence] --> E
```

The six core checks cover certificate registration, processor registration,
state consent, GSTIN status, annual capacity, and duplicate certificate IDs.
Seven advanced signals examine capacity plausibility, behavioral patterns,
network patterns, invoice references, cross-source consistency, transfers, and
the CTO chain.

Not every signal can run for every certificate. The network signal is batch
only, and checks return **UNAVAILABLE** when required evidence is missing.

## What the Verdict Means

| Result | Meaning |
|---|---|
| **VERIFIED** | Required checks passed against the records available to this deployment. |
| **FLAGGED** | A check found a mismatch, failed condition, or anomaly that merits review. |
| **UNAVAILABLE** | The service could not complete a required check or the evidence was not available. |

EPR Verify supports screening and review. It does **not** independently witness
recycling, certify a certificate as legally valid, or claim that its output is
court-admissible. A reviewer should investigate flagged results and verify
underlying records with the relevant authorities.

## Deep Dive

### Evidence and auditability

The verification flow records results and can append audit entries to the
configured database. Audit entries are linked with SHA-256 hashes. Batch
results also show a digest for each result. These controls help reviewers trace
changes; they do not prove that source data was authentic when entered.

### Architecture

- **Experience:** certificate check, batch review, public QR-resolution route,
  PIBO dashboard, and recycler passport.
- **Verification:** six core checks plus seven advanced signal families.
- **Evidence:** configured certificate, processor, consent, GSTIN, invoice,
  transfer, and behavioral records.
- **Persistence:** PostgreSQL via Drizzle; Supabase services are available for
  authentication and hosted database workflows.
- **Controls:** request validation, rate limiting, and hash-linked audit
  entries.

### Current boundaries

- The public demo uses sample fixtures. It is not connected to a live CPCB
  certificate registry.
- Database-backed results depend on the records supplied to the deployment;
  incomplete or stale records can limit the verdict.
- Live GSTIN verification uses a configured third-party provider. Provider
  access and availability are separate from EPR certificate verification; it
  requires `gstn_live` mode and the server-side `GSTIN_API_KEY`.
- No published benchmark establishes a 4-second single check or a 12-minute
  50,000-certificate batch. Performance depends on data sources and deployment.

### For engineering teams

The application uses Next.js 15, React 19, strict TypeScript, PostgreSQL,
Drizzle, and Vitest. The API accepts certificate verification requests; the
`/check` experience supports single and batch review. The suite currently has
**22 passing tests**.

For implementation details, see the
[verification methodology](docs/METHODOLOGY.md),
[product specification](docs/SPEC.md), and
[API route](src/app/api/verify/route.ts).

## Next Step

To evaluate certificate-level accuracy beyond the fixtures, provide real EPR
certificate IDs and authoritative source records for a controlled validation
pilot. Start with a small set of known-valid, expired, and disputed examples.

## License

[MIT](LICENSE)
