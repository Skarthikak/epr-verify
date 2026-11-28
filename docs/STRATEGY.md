# EPR Verify — Business & GTM Playbook

This document covers commercial strategy, market expansion, funding, legal evidence,
and institutional risk. Product and technical implementation details live in
`SPEC.md` and `METHODOLOGY.md`.

## Pricing Tiers

The following prices are planning assumptions and should be validated through
customer discovery before launch.

| Tier | Intended customer | Included capabilities | Indicative pricing |
|---|---|---|---|
| Open QR | Public consumers and regulators | Public certificate resolution and limited status | Free |
| Verification | Individual PIBOs and PWPs | Certificate lookup, compliance checks, and basic dashboards | ₹25,000/year |
| Compliance | Consultancy and EPR fleet customers | Bulk verification, multi-client dashboards, and exports | ₹3 lakh/year base |
| Enterprise | Large PIBOs, SPCBs, or CPCB-aligned programs | SSO, API access, audit export, SLA, and custom workflows | ₹12 lakh–₹30 lakh/year |
| Evidence | Banks, ESG firms, and legal teams | Evidence packages and controlled audit access | Custom contract |

## Revenue Projections

Planning targets are directional and exclude GST and implementation fees.

| Period | Indicative ARR | Primary revenue mix |
|---|---:|---|
| Year 1 | ₹2 crore | Compliance subscriptions and consultancy pilots |
| Year 2 | ₹8 crore | Large-PIBO contracts and regulator/SLA deployments |
| Year 3 | ₹25 crore | Institutional, bank/ESG, and multi-state platform revenue |

Revenue should be tracked against recurring subscription revenue, annual
verification volume, pilot conversion, implementation fees, and evidence
package utilization.

## Funding Path

| Stage | Goal | Indicative use |
|---|---|---|
| Bootstrapping | Build the open-core product and repeatable methodology | Engineering, infrastructure, and legal documentation |
| Grants and policy pilots | Demonstrate outcomes with SPCBs, CPCBs, or innovation programs | Integrations, field validation, and pilot operations |
| Seed | Scale sales and implementation | GTM hires, compliance partnerships, and GSTN/licensed data costs |
| Growth | Expand across states and institutional buyers | Enterprise infrastructure, auditor relationships, and API distribution |

Funding should remain subordinate to measurable certificate-verification volume,
customer retention, and independent evidence quality.

## 5-Stage GTM Rollout

| Stage | Focus | Market motion |
|---|---|---|
| 1. Consultancies | Design partners and implementation channels | Embed EPR Verify in compliance preparation and certificate review |
| 2. Large PIBOs | High-volume recurring users | Sell dashboard, capacity, and duplicate-risk workflows |
| 3. D2C / QR | Consumer-facing trust distribution | Deploy public QR resolution across packaging and digital channels |
| 4. SPCB / CPCB | Institutional adoption | Pursue state pilots, CPCB alignment, and a central memorandum of understanding |
| 5. Banks / ESG | Evidence consumers | Offer verified evidence exports for credit, ESG, procurement, and diligence |

## Legal Evidence Roadmap

| Milestone | Evidence objective | Commercial and legal value |
|---|---|---|
| CPCB MoU | Establish official data-source alignment and operating responsibilities | Improves institutional trust and reduces disputed records |
| DigiLocker integration | Bind certificates and authorized records to a verifiable digital identity | Supports portable, standardized evidence |
| eSign | Provide accountable, timestamped approvals and exports | Strengthens authority and non-repudiation |
| NGT readiness | Preserve defensible audit trails and reproducible verification results | Enables evidence submission and court-facing review |
| 2026 PWM auditor mandate | Integrate independent-auditor workflows and controlled evidence exports | Converts compliance obligations into recurring enterprise demand |

Record retention should remain at least 8 years. Audit-log entries must remain
append-only and verifiable, with no silent updates or deletions.

## Political Capture Risk

**Risk: Political capture (Medium-High).** Connected PWPs or PIBOs may attempt
to pressure SPCBs, influence record handling, or delay adverse findings.

| Mitigation | Implementation |
|---|---|
| Central CPCB MoU | Define source authority, escalation, and record reconciliation at the national level |
| Open-source transparency | Publish public application, schema, methodology, and documentation under MIT terms |
| Independent-auditor mandate | Support reproducible evidence under the 2026 PWM independent-auditor legal mandate |
| Append-only evidence | Preserve immutable audit-log entries and timestamped verification outcomes |
| Role separation | Enforce RLS boundaries across Public, PIBO, PWP, SPCB, CPCB, and court roles |
| External escalation | Retain disclosed methodology and evidence export paths for NGT/Court review |
