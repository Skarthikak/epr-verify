# EPR Certificate Verification Methodology v1.0

1. Verify whether the certificate ID exists in the database.
   - Data source: `certificates.id`
2. Verify whether the Plastic Waste Processor (PWP) is active.
   - Data source: `pwps.status`
3. Verify whether the Consent to Operate (CTO) has not expired.
   - Data source: `ctos.expiryDate`, `ctos.status`, and `ctos.pwpId`
4. Verify whether the PWP GSTIN is active.
   - Data source: GSTN via GSP wrapper (`gstinapi.com`)
5. Verify whether issued quantity is within the registered 12-month capacity.
   - Data source: `certificates.quantity`, `certificates.issueDate`, and `pwps.registeredCapacity`
6. Verify whether the external certificate ID is unique.
   - Data source: `certificates.externalId`

## Retention

Retain verification records and audit history for 8 years.

## Immutability

The `auditLog` is append-only. No deletion is permitted. Edits must be recorded as a new audit-log entry with a timestamp.

## Legal Reference

Analogous to audit trail requirement under Rule 3(1), Companies (Accounts) Rules, 2014
