<div align="center">

# EPR Verify

### **Scan. Verify. Trust.**
*Instant, audit-ready Extended Producer Responsibility (EPR) certificate verification for India's plastic packaging compliance ecosystem.*

[![Live Demo](https://img.shields.io/badge/Live_Demo-epr--verify.vercel.app-16a34a?style=for-the-badge)](https://epr-verify.vercel.app/check)
[![Compliance](https://img.shields.io/badge/Framework-India_PWM_Rules_&_Rule_11A-0f172a?style=for-the-badge)](#compliance-notice)
[![Status](https://img.shields.io/badge/Access-Public_Lookup_&_Enterprise_Pilots-2563eb?style=for-the-badge)](#commercial--pilot-inquiries)

</div>

---

## Why EPR Verify?

Plastic waste compliance shouldn't rely on static PDFs, spreadsheets, or guesswork. **EPR Verify** gives brands (PIBOs), compliance auditors, procurement teams, and conscious consumers a single, fast interface to validate Extended Producer Responsibility certificates and processor records—with honest, evidence-backed verdicts.

- **Built for Speed:** Go from a QR scan or certificate ID to a structured compliance verdict in seconds.
- **Built for Honesty:** Clearly distinguishes `Verified`, `Flagged`, `Pending`, `Not Found`, and `Unavailable` so a temporary registry outage is never misrepresented as a forged certificate.
- **Built for Audit Readiness:** Every check surfaces reason codes, source context, and evidence counts—no black-box "green ticks."
- **Privacy by Design:** Public lookups expose only non-sensitive reference attributes; sensitive operational records and write paths remain locked down.

---

## Who It's For

| Audience | How They Use EPR Verify |
| :--- | :--- |
| **PIBOs & FMCG Brands** | Pre-screen supplier claims and reconcile recycling credits before statutory filings. |
| **Compliance & Audit Teams** | Review structured check summaries, status changes, and provenance trails across vendors. |
| **Consumers & Packaging Reviewers** | Scan pack-level QR codes to confirm authenticity and recycling accountability on the spot. |
| **Recyclers & PWPs** | Showcase verified, tamper-evident compliance records to win enterprise brand contracts. |

---

## Key Capabilities

- **Single Certificate Lookup (`/check`):** Enter any EPR certificate ID to receive a normalized status card with clear reason codes.
- **Direct QR Resolution (`/qr/<certificate-id>`):** Deep-linkable verification pages designed for on-pack QR printing and instant mobile checks.
- **Indexed PWP Reference Directory:** Browse real, publicly disclosed Plastic Waste Processor (PWP) units by name, state jurisdiction, and source reference.
- **Transparent Check Breakdown:** Individual pass/flag/pending/unavailable check rows so reviewers see *why* a verdict was reached.
- **Resilient Degraded States:** Graceful handling when upstream sources cannot be reached, preserving trust with zero misleading results.

---

## Roadmap & Planned Features

### Phase 1 — Core Verification (Live & Hardening)
- [x] Unified certificate lookup flow across `/check` and `/qr/[id]`
- [x] Read-only public PWP reference directory (385 indexed records)
- [x] Strict, transparent verdict taxonomy (`Verified`, `Flagged`, `Pending`, `Unavailable`)
- [x] Hardened public access controls and read-only data views

### Phase 2 — Enterprise Workflows (Planned)
- [ ] **Batch CSV & Manifest Reconciliation:** Upload supplier spreadsheets to verify hundreds of certificate IDs in one pass and export audit reports.
- [ ] **Automated Change & Expiry Alerts:** Notify compliance teams when a monitored certificate nears expiration, changes status, or lacks corroboration.
- [ ] **Exportable Evidence Packs:** Generate timestamped, shareable PDF verification summaries for internal reviews and ESG reporting.

### Phase 3 — Ecosystem & API Scale (Planned)
- [ ] **Authenticated B2B Verification API:** Integrate real-time EPR checks directly into ERP, procurement, and vendor onboarding pipelines.
- [ ] **Webhook Notifications:** Push status-change events straight to compliance dashboards and Slack/email workflows.
- [ ] **Expanded Registry & Partner Feeds:** Broaden corroborated coverage across authorized recyclers, co-processors, and state jurisdictions.

---

## Live Demo

- **Web Lookup:** [`https://epr-verify.vercel.app/check`](https://epr-verify.vercel.app/check)
- **QR Route Example:** `https://epr-verify.vercel.app/qr/<certificate-id>`

---

## Commercial & Pilot Inquiries

Interested in running a pilot, connecting your procurement workflow, or integrating automated EPR verification for your brand?

Reach out to the **EPR Verify** team with your target monthly verification volume, PIBO/PWP category, and reporting needs to schedule a tailored walkthrough.

---

## Compliance Notice

Verification outputs summarize available public reference records and automated consistency checks. Statutory compliance determinations, certificate issuance, and enforcement remain subject to official CPCB/SPCB filings and portals.

<div align="center">
  <sub>© 2026 EPR Verify · Built for transparent, audit-ready EPR compliance.</sub>
</div>
