import {
  getPublicPwpList,
} from "../src/lib/adapters/cpcb/public-pwp-list.ts";
import { getMpcbComplianceDashboard } from "../src/lib/adapters/mpcb/compliance-dashboard.ts";

async function main() {
  const [pwps, dashboard] = await Promise.all([
    getPublicPwpList(),
    getMpcbComplianceDashboard(),
  ]);
  const missingAddresses = pwps.filter((pwp) => !pwp.address).length;

  console.log(`CPCB public PWP list: ${pwps.length} entries`);
  console.table(pwps.slice(0, 10));
  if (missingAddresses > 0) {
    console.log(
      `CPCB source has no address printed for ${missingAddresses} entries; those addresses are null.`,
    );
  }
  console.log(
    `We have ${pwps.length} real PWP names from public sources.`,
  );
  console.log(
    "GSTN cross-reference: the CPCB list does not contain GSTINs; no GSTINs were inferred from names or addresses.",
  );

  console.log(
    "MPCB public dashboard metrics (application counts, not registration totals):",
  );
  console.log(
    JSON.stringify(
      {
        totalServices: dashboard.totalServices,
        applicationsReceived: dashboard.applicationsReceived,
        applicationsDisposed: dashboard.applicationsDisposed,
        applicationsDisposedWithinReceived:
          dashboard.applicationsDisposedWithinReceived,
        applicationsInProcess: dashboard.applicationsInProcess,
        applicationsOnHold: dashboard.applicationsOnHold,
        compliancePercent: dashboard.compliancePercent,
        retrievedAt: dashboard.retrievedAt,
      },
      null,
      2,
    ),
  );
  console.log("MPCB applications by service:");
  console.table(dashboard.byService);
  console.log(
    "District breakdown: not exposed by the public dashboard endpoints inspected.",
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown failure";
  console.error(`Public-data test failed: ${message}`);
  process.exitCode = 1;
});
