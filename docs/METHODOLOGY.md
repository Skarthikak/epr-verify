# EPR Certificate Verification Methodology v1.0

Certificates are evaluated using these rules:

1. **Certificate exists** — Confirm the certificate ID resolves to a record.
   **Data source:** `certificates` table (`id`).
2. **PWP is active** — Confirm the processor is currently active.
   **Data source:** `pwps` table (`status`).
3. **CTO is current** — Confirm the processor's Consent to Operate has not
   expired.
   **Data source:** `ctos` table (`status` and `expiryDate`), associated through
   `pwpId`.
4. **GSTIN is active** — Check that the processor's GST registration is active.
   **Data source:** GSTN GSP wrapper API (`gstinapi.com`), using the GSTIN from
   the `pwps` table.
5. **Issued quantity is within capacity** — Confirm quantities issued during
   the trailing 12-month window do not exceed the processor's registered
   capacity.
   **Data source:** `certificates` table (`quantity` and `issueDate`) and
   `pwps` table (`registeredCapacity`).
6. **No duplicate external ID** — Confirm the external certificate reference is
   not duplicated.
   **Data source:** `certificates` table (`externalId`).

## Records and audit trail

- **Retention:** Retain verification records and associated audit history for
  8 years.
- **Immutability:** The `auditLog` is append-only. Do not delete audit entries;
  record edits as new log entries with a timestamp.

## Legal reference

Analogous to audit trail requirement under Rule 3(1), Companies (Accounts)
Rules, 2014.
