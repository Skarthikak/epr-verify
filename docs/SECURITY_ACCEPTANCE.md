# Enterprise security and integration acceptance

This checklist is mandatory before production approval. A successful Git commit is not a test result.

## Tenant authorization

- An active tenant member can read only rows belonging to that tenant.
- A suspended/revoked member cannot read tenant data after the membership change commits.
- A viewer or auditor cannot insert certificate evidence or settlement intents.
- An operator can insert manual certificate evidence but cannot create settlement intents.
- Compliance can create settlement intents but cannot activate/revoke device keys or change settlement state.
- No authenticated tenant role can mutate or delete registry snapshots, certificate evidence, transfer observations, offline events or processing proofs.
- Device activation/revocation, official registry ingestion, transfer ingestion, processing proof ingestion and settlement state changes are performed by an authenticated service integration.

## Certificate verification

- Existing saved certificate IDs resolve case-insensitively after normalization.
- Existing certificate records retain current revoked/expired/inactive/capacity/GSTIN behavior.
- Existing public processor directory records remain SOURCE_VERIFIED, never silently upgraded to certificate VERIFIED.
- Fact-check discrepancies remain visible as failed/flagged evidence checks.
- The public QR view shows each available check, its status and a safe explanation.
- Public responses never disclose full GSTIN, internal notes, provider secrets or private tenant data.

## Offline operations

- Event UUID is unique and replay is idempotently rejected.
- Signature, public key status, device-to-tenant binding, payload hash and clock skew are validated before persistence.
- Duplicate callbacks/events cannot create duplicate processing or settlement records.
- Invalid events are rejected or quarantined with a reason code and immutable audit trail.

## Settlement and regulator integration

- An internal transfer is never described as an official portal transfer.
- A payment or escrow provider must authorize and execute any money movement.
- Provider callbacks require signature validation and replay protection.
- Every stream adapter has its own effective-dated, regulator-reviewed rules.
- Unavailable official evidence remains pending/unavailable; scraped documents or AI extraction do not become regulatory confirmation.

## Commands to run in a repository-capable environment

1. Install the exact lockfile dependencies with the repository's supported package manager.
2. Run npm run typecheck.
3. Run npm run lint.
4. Run npm test.
5. Run npm run build.
6. Apply Supabase migrations 010 and 011 to a disposable production-like database.
7. Execute positive and negative RLS tests for every tenant role and new table.
8. Run migration forward-recovery and database restore drills.

Record command output, environment versions and database migration state in the pull request. Do not mark any gate complete without its evidence.
