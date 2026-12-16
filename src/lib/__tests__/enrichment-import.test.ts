import { describe, expect, it } from "vitest";
import { parseEnrichmentRecords } from "../../../scripts/enrich-records";

describe("parseEnrichmentRecords", () => {
  it("parses quoted CSV values and maps imported enrichment columns", () => {
    const [record] = parseEnrichmentRecords(
      [
        "unit_name,state_code,cto_name,cto_expiry,gstin,registered_capacity_mt,issued_last_12_months_mt,valid_from,valid_until,epr_category",
        '"GreenPack, Industries",MH,MPCB CTO,2027-01-31,27ABCDE1234F1Z5,1200,800,2026-01-01,2027-01-31,Plastic',
      ].join("\n"),
      ".csv",
    );

    expect(record).toEqual({
      unitName: "GreenPack, Industries",
      stateCode: "MH",
      ctoName: "MPCB CTO",
      ctoExpiry: "2027-01-31",
      gstin: "27ABCDE1234F1Z5",
      registeredCapacityMt: 1200,
      issuedLast12MonthsMt: 800,
      validFrom: "2026-01-01",
      validUntil: "2027-01-31",
      eprCategory: "Plastic",
    });
  });

  it("rejects malformed GSTIN values", () => {
    expect(() =>
      parseEnrichmentRecords(
        JSON.stringify([
          {
            unit_name: "GreenPack Industries",
            state_code: "MH",
            gstin: "not-a-gstin",
          },
        ]),
        ".json",
      ),
    ).toThrow("invalid GSTIN");
  });
});
