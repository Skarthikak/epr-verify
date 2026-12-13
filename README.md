# EPR Verify

Open an EPR certificate QR link. See what the available records support—and what they do not.

[Live Demo →](https://epr-verify.vercel.app/check)

| 3 outcomes | Verified | Flagged |
|---|---|---|
| `VERIFIED · FLAGGED · UNAVAILABLE` | Available records satisfy the configured required checks. This is not proof that physical recycling took place. | A mismatch or anomaly needs review. The result includes available evidence and a reason. |

| Unavailable |
|---|
| Required evidence or a source could not be reached. This does not mean the certificate is fake. |

```text
+-------------------------+
| EPR VERIFY - DEMO ONLY  |
| ID: EXAMPLE-001         |
| RESULT: VERIFIED*       |
+-------------------------+
```

*Illustrative only. Not an official CPCB mark or proof of recycling.*

## Who uses this

| Audience | Purpose |
|---|---|
| Companies | Review records and certificate status |
| Regulators | Prioritize cases for follow-up |
| Compliance teams | Inspect verification rationale |
| Consumers | Open a linked certificate result |

## Verification model

| Feature | Status |
|---|---|
| Checks | 13 configured checks across two gates |
| Audit log | Hash-chained entries detect changes |
| Coverage | 28 Indian states |
| Scope | Screening, not certification |

EPR Verify supports review. It is not a regulator's endorsement, legal opinion, or court-admissibility claim.

## Honest status

GSTIN provider integration has been tested live. The public demo uses sample certificate records; a live CPCB certificate registry integration is not connected.

Results reflect the records available to the deployment. EPR Verify does not independently witness recycling.

Dark, minimal, and purpose-built. One input. Thirteen checks. One verdict. No clutter.

## Quick Start

```bash
git clone https://github.com/Skarthikak/epr-verify.git
cd epr-verify
npm install
cp .env.example .env.local
npx supabase start
npx supabase migration up
npm run dev
```

The public demo uses illustrative records. Do not treat demo IDs or results as official certificate records.

## License

[MIT](LICENSE)
