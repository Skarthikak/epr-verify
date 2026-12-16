import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { appendAuditEntryMock, getDbMock, verifyGstinMock } = vi.hoisted(() => ({
  appendAuditEntryMock: vi.fn(),
  getDbMock: vi.fn(),
  verifyGstinMock: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ getDb: getDbMock }));
vi.mock("@/lib/gstn", () => ({ verifyGstin: verifyGstinMock }));
vi.mock("@/lib/security/audit-logger", () => ({
  appendAuditEntry: appendAuditEntryMock,
}));

import { verifyCertificate } from "@/lib/verify";
import { DEMO_RECORDS } from "@/lib/demo-samples";

type SelectQuery = {
  from: () => SelectQuery;
  leftJoin: () => SelectQuery;
  where: () => SelectQuery;
  limit: () => SelectQuery;
  then: <TResult1 = unknown[], TResult2 = never>(
    onfulfilled?:
      | ((value: unknown[]) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?:
      | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
      | null,
  ) => PromiseLike<TResult1 | TResult2>;
};

function makeSelectQuery(result: unknown[]): SelectQuery {
  const query: SelectQuery = {
    from: () => query,
    leftJoin: () => query,
    where: () => query,
    limit: () => query,
    then: (onfulfilled, onrejected) =>
      Promise.resolve(result).then(onfulfilled, onrejected),
  };
  return query;
}

function mockDatabase(selectResults: unknown[][]) {
  const results = [...selectResults];
  const db = {
    select: vi.fn(() => makeSelectQuery(results.shift() ?? [])),
    insert: vi.fn(() => ({
      values: vi.fn().mockResolvedValue(undefined),
    })),
  };
  getDbMock.mockReturnValue(db);
  return db;
}

const activeCertificate = {
  id: "certificate-id",
  certId: "CERT-1",
  certificateStatus: "active",
  pwpId: "pwp-id",
  quantityKg: "10000",
  recycledContent: "50",
  pwpName: "Processor",
  pwpGstin: "GSTIN-1",
  pwpStatus: "ACTIVE",
  registeredCapacityKg: "100000",
  pwpRecordId: "pwp-record-id",
  piboName: "Brand",
};

describe("verifyCertificate flagged paths", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns not_found for a certificate that does not exist", async () => {
    mockDatabase([[]]);

    await expect(verifyCertificate("MISSING")).resolves.toMatchObject({
      status: "not_found",
      checks: [],
    });
  });

  describe("verifyCertificate demo mode", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "development");
    });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("looks up certificate IDs case-insensitively and returns the full record", async () => {
      await expect(verifyCertificate("cpcb-pub-tn-50000")).resolves.toMatchObject({
        status: "VERIFIED",
        data: {
          registrationRef: "CPCB Public Registry (PDF_III_merged.pdf)",
          dataSource: "CPCB Official PWP Directory (50,000 TPA Co-processor)",
        },
      });
    });

    it("returns not_found for unknown certificate IDs", async () => {
      await expect(verifyCertificate("UNKNOWN-CERT")).resolves.toMatchObject({
        status: "not_found",
        checks: [],
      });
    });

    it("returns unavailable instead of throwing on database failures", async () => {
      vi.stubEnv("DATABASE_URL", "postgres://fixture.invalid/epr");
      vi.stubEnv("NODE_ENV", "test");
      getDbMock.mockImplementationOnce(() => {
        throw new Error("database unavailable");
      });

      try {
        await expect(verifyCertificate("CERT-FAIL")).resolves.toMatchObject({
          status: "UNAVAILABLE",
          message: "Database temporarily unreachable. Try again later.",
        });
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("short-circuits seed samples before database access in production mode", async () => {
      vi.stubEnv("DATABASE_URL", "postgres://fixture.invalid/epr");
      vi.stubEnv("NODE_ENV", "production");
      getDbMock.mockImplementation(() => {
        throw new Error("database should not be queried for samples");
      });

      try {
        await expect(verifyCertificate("TEST-001")).resolves.toMatchObject({
          status: "VERIFIED",
        });
        await expect(verifyCertificate("TEST-002")).resolves.toMatchObject({
          status: "VERIFIED",
        });
        await expect(verifyCertificate("TEST-003")).resolves.toMatchObject({
          status: "UNAVAILABLE",
        });
        await expect(verifyCertificate("TEST-004")).resolves.toMatchObject({
          status: "FLAGGED",
          reason: "CAPACITY_EXCEEDED",
        });
        expect(getDbMock).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("includes the CTO expiry and invoice audit note for expired records", async () => {
      await expect(verifyCertificate("CPCB-PUB-MH-665")).resolves.toMatchObject({
        status: "FLAGGED",
        reason: "CTO_EXPIRED",
        data: {
          ctoExpiry: "2026-08-31",
          invoiceAuditNote:
            "Public MPCB/CPCB Direction (18.06.2024): 698 portal sale entries vs. 2 uploaded invoices",
        },
      });
    });

    it("flags records with an inactive GST status", async () => {
      const record = DEMO_RECORDS["CPCB-PUB-TN-50000"];
      const originalStatus = record.gstStatus;
      record.gstStatus = "SUSPENDED";

      try {
        await expect(
          verifyCertificate("CPCB-PUB-TN-50000"),
        ).resolves.toMatchObject({
          status: "FLAGGED",
          reason: "GSTIN_INACTIVE",
        });
      } finally {
        record.gstStatus = originalStatus;
      }
    });

    it("flags capacity and power anomalies", async () => {
      await expect(verifyCertificate("CPCB-PUB-TN-556")).resolves.toMatchObject({
        status: "FLAGGED",
        reason: "CAPACITY_EXCEEDED",
      });
      await expect(
        verifyCertificate("TEST-SYNTHETIC-POWER-01"),
      ).resolves.toMatchObject({
        status: "FLAGGED",
        reason: "POWER_CONSUMPTION_ANOMALY",
      });
    });

    it("returns the four seed-backed demo verdicts", async () => {
      await expect(verifyCertificate("TEST-001")).resolves.toMatchObject({
        status: "VERIFIED",
      });
      await expect(verifyCertificate("TEST-002")).resolves.toMatchObject({
        status: "VERIFIED",
      });
      await expect(verifyCertificate("TEST-003")).resolves.toMatchObject({
        status: "UNAVAILABLE",
      });
      await expect(verifyCertificate("TEST-004")).resolves.toMatchObject({
        status: "FLAGGED",
        reason: "CAPACITY_EXCEEDED",
      });
    });
  });

  it("partially verifies source-backed PWP records from public data", async () => {
    const recordId = "550e8400-e29b-41d4-a716-446655440000";
    const sourceRecord = {
      id: recordId,
      unitName: "Example PWP",
      address: null,
      stateCode: "MH",
      registrationType: "Recycler",
      ctoName: null,
      ctoExpiry: null,
      gstin: null,
      registeredCapacityMt: null,
      issuedLast12MonthsMt: null,
      validFrom: null,
      validUntil: null,
      eprCategory: null,
      lastEnrichedAt: null,
      sourceUrl: "https://example.test/pwp.pdf",
      sourceName: "CPCB_PWP_PDF",
      fetchedAt: new Date("2026-12-01T00:00:00.000Z"),
      factCheckStatus: "unverifiable",
      factCheckNotes: null,
    };
    mockDatabase([[sourceRecord]]);

    const result = await verifyCertificate(recordId);

    expect(result).toMatchObject({
      status: "source_verified",
      reason: "VERIFIED (partial — 3/13 checks from public data)",
      pendingFields: [
        "cto_name",
        "cto_expiry",
        "gstin",
        "registered_capacity_mt",
        "issued_last_12_months_mt",
        "valid_from",
        "valid_until",
        "epr_category",
      ],
      stale: true,
      data: {
        unitName: "Example PWP",
        address: null,
        stateCode: "MH",
        registrationType: "Recycler",
        ctoName: null,
        ctoExpiry: null,
        gstin: null,
        registeredCapacityMt: null,
        issuedLast12MonthsMt: null,
        validFrom: null,
        validUntil: null,
        eprCategory: null,
        lastEnrichedAt: null,
        sourceUrl: "https://example.test/pwp.pdf",
        sourceName: "CPCB_PWP_PDF",
        fetchedAt: "2026-12-01T00:00:00.000Z",
        factCheckStatus: "unverifiable",
        factCheckNotes: null,
      },
    });
    const checks = result.checks ?? [];
    expect(checks).toHaveLength(19);
    expect(checks.slice(0, 6)).toMatchObject([
      {
        name: "Source Record",
        status: "pass",
        detail: "Unit found in real_pwp_records",
        evidence: "CPCB_PWP_PDF 2026-12-01T00:00:00.000Z",
      },
      {
        name: "State Match",
        status: "pass",
        detail: "State code: MH",
      },
      {
        name: "Fact Check Status",
        status: "flag",
        detail: "unverifiable",
      },
      { name: "CTO Details", status: "pending", detail: "Not yet enriched" },
      { name: "GSTIN", status: "pending", detail: "Not yet enriched" },
      {
        name: "Registered Capacity",
        status: "pending",
        detail: "Not yet enriched",
      },
    ]);
    expect(
      Object.fromEntries(
        checks.slice(6).map(({ check, status }) => [check, status]),
      ),
    ).toEqual({
      certificate_registry: "pass",
      pwp_registration: "pass",
      spcb_consent: "warning",
      gstin_status: "warning",
      annual_capacity: "warning",
      duplicate_certificate: "pass",
      capacity_plausibility: "unavailable",
      behavioral_anomaly: "unavailable",
      network_anomaly: "unavailable",
      gst_irn: "unavailable",
      cross_source_consistency: "unavailable",
      transfer_anomaly: "unavailable",
      cto_chain: "unavailable",
    });
  });

  it("returns cached enrichment with a refresh note when live verification is disabled", async () => {
    const recordId = "550e8400-e29b-41d4-a716-446655440000";
    const lastEnrichedAt = new Date("2026-12-10T12:00:00.000Z");
    mockDatabase([
      [
        {
          id: recordId,
          unitName: "Example PWP",
          address: "Mumbai",
          stateCode: "MH",
          registrationType: "Recycler",
          ctoName: "MPCB CTO",
          ctoExpiry: "2027-01-31",
          gstin: "27ABCDE1234F1Z5",
          registeredCapacityMt: "1200",
          issuedLast12MonthsMt: "800",
          validFrom: "2026-01-01",
          validUntil: "2027-01-31",
          eprCategory: "Plastic",
          lastEnrichedAt,
          sourceUrl: "https://example.test/pwp.pdf",
          sourceName: "CPCB_PWP_PDF",
          fetchedAt: new Date("2026-12-01T00:00:00.000Z"),
          factCheckStatus: "unverifiable",
          factCheckNotes: null,
        },
      ],
    ]);

    vi.stubEnv("SCRAPER_ENABLED", "false");
    try {
      await expect(
        verifyCertificate(recordId, { refreshRequested: true }),
      ).resolves.toMatchObject({
        status: "source_verified",
        pendingFields: [],
        stale: true,
        notes: [
          "Live verification unavailable. Data last enriched: 2026-12-10T12:00:00.000Z.",
        ],
        data: {
          ctoName: "MPCB CTO",
          gstin: "27ABCDE1234F1Z5",
          registeredCapacityMt: "1200",
          lastEnrichedAt: "2026-12-10T12:00:00.000Z",
        },
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("flags a certificate whose PWP is inactive", async () => {
    mockDatabase([[{ ...activeCertificate, pwpStatus: "INACTIVE" }]]);

    await expect(verifyCertificate("CERT-1")).resolves.toMatchObject({
      status: "FLAGGED",
      reason: "The processor is not active.",
    });
  });

  it("flags a certificate without a current active CTO", async () => {
    mockDatabase([[activeCertificate], []]);

    await expect(verifyCertificate("CERT-1")).resolves.toMatchObject({
      status: "FLAGGED",
      reason: "The processor's CTO is expired or inactive.",
    });
  });

  it("flags a certificate when GSTIN verification is cancelled", async () => {
    mockDatabase([[activeCertificate], [{ id: "cto-id" }]]);
    verifyGstinMock.mockResolvedValue({ status: "CANCELLED" });

    await expect(verifyCertificate("CERT-1")).resolves.toMatchObject({
      status: "FLAGGED",
      reason: "The processor's GSTIN is not active.",
    });
    expect(verifyGstinMock).toHaveBeenCalledWith("GSTIN-1");
  });

  it("flags certificates that exceed registered capacity", async () => {
    mockDatabase([
      [activeCertificate],
      [{ id: "cto-id" }],
      [{ exceedsCapacity: true }],
    ]);
    verifyGstinMock.mockResolvedValue({ status: "ACTIVE" });

    await expect(verifyCertificate("CERT-1")).resolves.toMatchObject({
      status: "FLAGGED",
      reason:
        "Certificates issued in the last 12 months exceed registered capacity.",
    });
  });

  it("flags a duplicate external certificate ID", async () => {
    mockDatabase([
      [activeCertificate],
      [{ id: "cto-id" }],
      [{ exceedsCapacity: false }],
      [{ id: "certificate-id" }, { id: "duplicate-id" }],
    ]);
    verifyGstinMock.mockResolvedValue({ status: "ACTIVE" });

    await expect(verifyCertificate("CERT-1")).resolves.toMatchObject({
      status: "FLAGGED",
      reason: "The external certificate ID is duplicated.",
    });
  });
});
