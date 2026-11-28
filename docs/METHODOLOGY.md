# EPR Certificate Verification Methodology (v1.0)

EPR Verify performs the following automated checks in strict order. A check
failure must produce a `FLAGGED` result; all checks must pass for the result to
be `VERIFIED`.

1. **PIBO & Certificate existence in registry**
   - Check whether the PIBO and certificate exist in the CPCB Common Portal
     and/or the internal synchronized database.
   - The certificate ID must resolve to an existing, attributable certificate
     record.

2. **PWP active authorization status**
   - Check the Plastic Waste Processor (PWP) authorization status on the CPCB
     Portal.
   - Verification continues only if the PWP is currently authorized and marked
     `ACTIVE`.

3. **SPCB Consent to Operate (CTO) active & unexpired**
   - Retrieve the PWP's SPCB CTO records.
   - Verify that a CTO is active and that its expiry date has not passed.

4. **PWP GSTIN active status**
   - Look up the PWP GSTIN through the Goods and Services Tax Network (GSTN)
     via a licensed GSP wrapper API, such as gstinapi.com.
   - The PWP GSTIN must be active.

5. **Cumulative issued quantity capacity check**
   - Sum the PWP's issued quantities over a rolling 12-month window.
   - The cumulative issued quantity must be less than or equal to the PWP's
     registered processing capacity for that window.

6. **Duplicate external certificate ID check**
   - Check the external certificate ID against the internal append-only ledger.
   - The external ID must not already have been issued or recorded as a
     duplicate.

## Record Retention

Verification records and related audit evidence must be retained for at least
8 years, analogous to the record-retention period contemplated by Companies Act
§128(5).

## Audit Log Immutability

The `audit_log` must be append-only: entries may be added but existing entries
must not be updated or deleted. This append-only immutability is analogous to
the electronic-record preservation and safeguard approach contemplated by Rule
3(1) of the Companies (Accounts) Rules, 2014.
