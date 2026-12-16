# EPR Verify

**India's first automated EPR certificate verification engine.** Scan a QR
code on a plastic package and check whether its claimed recycling happened.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) [![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js&logoColor=white)](https://nextjs.org/) [![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://typescriptlang.org/) [![Tests: 41 passing](https://img.shields.io/badge/Tests-41_passing-brightgreen)](#) [![Vulnerabilities: 0](https://img.shields.io/badge/Vulnerabilities-0-brightgreen)](#) [![Live Demo](https://img.shields.io/badge/●_Live-Demo-22c55e?style=flat-square)](https://epr-verify.vercel.app)

> **👉 [Verify a certificate now →](https://epr-verify.vercel.app/check)**

---

## The Problem in One Sentence

India's plastic rules require companies to prove they arranged recycling — but **nobody can verify that proof is real.**

Regulators do manual spot-checks; consumers have no way to check, and courts have no digital evidence trail. A company can print a QR code on a bottle and claim compliance with zero accountability.

---

## How EPR Verify Solves It

```mermaid
graph LR
    A["📱 Scan QR / Enter ID"] --> B["⚡ 13 Automated Checks"]
    B --> C{"Verdict"}
    C -->|All pass| D["🟢 VERIFIED"]
    C -->|Any fail| E["🔴 FLAGGED"]
    C -->|Source down| F["🟡 UNAVAILABLE"]
    C -->|Public registry row found| G["🟡 SOURCE VERIFIED"]
    D --> G["📋 Hash-Chained Evidence"]
    E --> G
    F --> G
```

| 🟢 Verified | 🔴 Flagged | 🟡 Unavailable | 🟡 Source verified |
|---|---|---|---|
| Every configured required check passed. | A mismatch or anomaly needs review. | A required source or record is unavailable. | A public registry row exists; missing details are pending authorized import. |

---

## Verification Gates
| Basic Gate (1-6) | Advanced Gate (7-13) |
|---|---|
| Certificate, PWP, CTO, GST, capacity, and duplicate checks. | Capacity, behavior, network, IRN, cross-source, transfer, and CTO-chain checks. |

## The EPR Verify Seal
```text
+-------------------------+
| EPR VERIFY - DEMO ONLY  |
| ID: EXAMPLE-001         |
| RESULT: VERIFIED*       |
+-------------------------+
```

*Illustrative only. Not an official CPCB mark or proof of recycling.*

---

## Who Uses This

| Audience | Use |
|---|---|
| Companies | Review certificate and processor status |
| Regulators | Prioritize cases for follow-up |
| Compliance teams | Inspect evidence and anomalies |
| Consumers | Open linked certificate results |
| Courts | Trace hash-chained evidence |

---

## Quick Start
```bash
git clone https://github.com/Skarthikak/epr-verify.git
cd epr-verify
npm install
cp .env.example .env.local
npm run dev
```

---

## Data Sources

| Source | Status |
|---|---|
| Supabase certificate records | 🟢 Integrated |
| GSTIN live adapter | 🟢 Integrated |
| CPCB PWP PDF adapter | 🟡 Parser ready; requires database import |
| MPCB enrichment | 🟡 Authorized CSV/JSON imports only; no live portal scraping |
| GST IRN adapter | 🟡 Provider configuration required |
| Live CPCB certificate registry | 🔴 Not connected |

Apply the migrations in `supabase/migrations/` before importing enrichment data. Enrichment accepts a user-provided CSV or JSON file with `unit_name`, `state_code`, and any of `cto_name`, `cto_expiry`, `gstin`, `registered_capacity_mt`, `issued_last_12_months_mt`, `valid_from`, `valid_until`, or `epr_category`.

Preview an import before writing:

```bash
npm run enrich -- --file data/batch1.csv --dry-run
npm run enrich -- --file data/batch1.csv
```

Imports update existing rows matched by `unit_name` and `state_code`; unmatched rows are skipped. The enrichment pipeline reads only the supplied file and does not make requests to government portals.

---

## Security

- React and Next.js patched to current secure releases
- Middleware bypass header rejection
- Strict security headers and permissions policy
- Request body, origin, and rate-limit controls
- Row-level security for database tables
- Hash-chained audit entries

---

## Roadmap

- [x] 13-check verification engine
- [x] Supabase seed fixtures and local verification
- [x] Circuit breakers and graceful unavailable results
- [ ] Live CPCB certificate registry integration
- [ ] Expanded state-level source coverage
- [ ] Continuous model retraining pipeline

---

## License

MIT
