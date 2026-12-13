# EPR Verify

**Open an EPR certificate QR link. See what the available records support—and what they do not.**

[![Build](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/Skarthikak/epr-verify/actions)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Security](https://img.shields.io/badge/security-hardened-green)](https://github.com/Skarthikak/epr-verify)

> 👉 Try it now → [Verify a certificate](https://epr-verify.vercel.app/check)

## The Problem

EPR recycling claims are difficult to verify quickly.

Certificates may be disconnected from processor, GST, CTO, or invoice records.

Green claims can hide missing evidence or unexplained anomalies.

Users need a transparent verdict without a false certification.

## The Solution

EPR Verify joins the available evidence and applies 13 deterministic checks.

It reports verified, flagged, or unavailable instead of guessing.

The result links each decision to evidence and a review reason.

| 🟢 Verified | 🔴 Flagged | 🟡 Unavailable |
|---|---|---|
| Configured required checks pass. This is not proof of physical recycling. | A mismatch or anomaly needs review. | Evidence or a source could not be reached. |

| Basic Gate (1-6) | Advanced Gate (7-13) |
|---|---|
| Certificate, PWP, CTO, GST, capacity, and duplicate checks. | Capacity, behavior, network, IRN, cross-source, transfer, and CTO-chain checks. |

```text
+-------------------------+
| EPR VERIFY - DEMO ONLY  |
| ID: EXAMPLE-001         |
| RESULT: VERIFIED*       |
+-------------------------+
```

*Illustrative only. Not an official CPCB mark or proof of recycling.*

## Who Uses This

| Audience | Use |
|---|---|
| Companies | Review certificate and processor status |
| Regulators | Prioritize cases for follow-up |
| Compliance teams | Inspect evidence and anomalies |
| Consumers | Open linked certificate results |

## Quick Start

```bash
git clone https://github.com/Skarthikak/epr-verify.git
cd epr-verify
cp .env.example .env.local
npx supabase start
npm run dev
```

## Data Sources

| Source | Status |
|---|---|
| Supabase seed fixtures | 🟢 Available |
| GSTIN live adapter | 🟢 Available |
| CPCB PWP PDF adapter | 🟡 Public-source coverage |
| MPCB compliance dashboard | 🟡 Public-source coverage |
| GST IRN adapter | 🟡 Requires provider configuration |
| Live CPCB certificate registry | 🔴 Not connected |

## Security

- React and Next.js patched to current secure releases
- Middleware bypass header rejected
- Strict security headers and permissions policy
- Request body, origin, and rate-limit controls
- Row-level security for database tables
- Hash-chained audit entries

## Roadmap

- [x] 13-check verification engine
- [x] Supabase seed fixtures and local verification
- [x] Circuit breakers and graceful unavailable results
- [ ] Live CPCB certificate registry integration
- [ ] Expanded state-level source coverage
- [ ] Continuous model retraining pipeline

## License

MIT
