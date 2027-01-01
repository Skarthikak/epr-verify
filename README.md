<div align="center">

# EPR Verify

### **Scan. Verify. Trust.**
*Enterprise evidence and reconciliation platform for India's Extended Producer Responsibility ecosystem.*

[![Live Demo](https://img.shields.io/badge/Live_Demo-epr--verify.vercel.app-16a34a?style=for-the-badge)](https://epr-verify.vercel.app/check)
[![Build](https://img.shields.io/badge/Build-Enterprise_Upgrade-0f172a?style=for-the-badge)](docs/ENTERPRISE_BUILD.md)

</div>

---

## Product scope

EPR Verify is being consolidated into one governed platform for PIBO due diligence, processor/PWP verification, certificate evidence, transfer reconciliation and operational proof across Plastic, E-Waste, Battery, Tyres and Used Oil.

- **PIBO and processor due diligence:** identity, registration, authorized activity, capacity, consent and validity evidence.
- **Certificate verification:** saved certificate lookup, source provenance, duplicate/capacity/expiry checks, QR audit view and immutable verification history.
- **Registry and transfer reconciliation:** source snapshots and explicit distinction between official portal transfers and internal ledger records.
- **Operations evidence:** signed offline weighbridge events, custody hand-offs and processing proofs.
- **Smart-Escrow hand-off:** evidence-gated settlement instructions for an authorized payment/escrow provider. EPR Verify does not itself hold funds.
- **AI-assisted review:** anomaly and document-extraction signals remain advisory and require evidence-backed human review.
- **Enterprise controls:** tenant isolation, role separation, append-only evidence, auditability and operational recovery.

## Verification principles

- `VERIFIED` requires current authoritative evidence for every required check.
- Missing evidence is `PENDING`; source failure is `UNAVAILABLE`; contradiction or expired required evidence is `FLAGGED`.
- Uploaded documents, QR codes, AI output, IoT readings and internal ledgers do not independently establish statutory compliance.
- Rules are stream-specific and versioned. Plastic requirements are not silently applied to other streams.
- Official CPCB/SPCB/EPRETP status is reported only when an authorized source supports it.

## Development

The consolidated enterprise build is being developed on `feature/epr-enterprise-upgrade`. See [Enterprise Build Contract](docs/ENTERPRISE_BUILD.md) for the module boundaries, trust model and acceptance gates.

The existing public lookup remains available at [epr-verify.vercel.app/check](https://epr-verify.vercel.app/check). New enterprise capabilities are additive until integration and regression testing is complete.

## Compliance notice

EPR Verify provides evidence organization and automated consistency checks. Statutory compliance determinations, certificate issuance, portal transfers and enforcement remain subject to the applicable official regulator portals, rules and authorities.
