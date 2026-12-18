import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  appendAuditEntryMock,
  getDbMock,
  hasDatabaseConnectionConfiguredMock,
  verifyGstinMock,
} = vi.hoisted(() => ({
  appendAuditEntryMock: vi.fn(),
  getDbMock: vi.fn(),
  hasDatabaseConnectionConfiguredMock: vi.fn(async () =>
    Boolean(process.env.DATABASE_URL),
  ),
  verifyGstinMock: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDb: getDbMock,
  hasDatabaseConnectionConfigured: hasDatabaseConnectionConfiguredMock,
}));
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
  id: "550e8400-e29b-41d4-a716-446655440001",
  certId: "CERT-1",
  certificateStatus: "active",
  pwpId: "550e8400-e29b-41d4-a716-446655440002",
  piboId: "550e8400-e29b-41d4-a716-446655440003",
  quantityKg: "10000",
  recycledContent: "50",
  pwpName: "Processor",
  pwpGstin: "GSTIN-1",
  pwpStatus: "ACTIVE",
  registeredCapacityKg: "100000",
  pwpRecordId: "550e8400-e29b-41d4-a716-446655440004",
  pwpAddress: "Processor address",
  pwpRegisteredAt: null,
  pwpState: "MH",
  pwpInspectionDate: null,
  piboName: "Brand",
  piboGstin: null,
  piboAnnualPlasticUsageKg: null,
  invoiceIrn: null,
  certificateAddress: null,
  issueDate: new Date("2026-01-01T00:00:00.000Z"),
  expiryDate: new Date("2027-01-01T00:00:00.000Z"),
};

const activeCto = {
  id: "550e8400-e29b-41d4-a716-446655440005",
  totalIntakeKg: null,
  issueDate: "2026-01-01",
  sourceState: "MH",
  issuingBody: "MPCB",
};

describe("verifyCertificate flagged paths", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns not_found for a certificate that does not exist", async () => {
    mockDatabase([[]]);

    await expect(verifyCertificate("MISSING")).resolves.toMatchObject({
      status: "NOT_FOUND",
      checks: [],
    });
  });

  describe("verifyCertificate demo mode", () => {
    beforeEach(() => {
      vi.stubEnv("NODE_ENV", "development");
      vi.stubEnv("DATA_MODE", "mock");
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
        status: "NOT_FOUND",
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
          message: "The verification service is temporarily unavailable.",
        });
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("does not trust local demo fixtures in production mode", async () => {
      vi.stubEnv("DATABASE_URL", "postgres://fixture.invalid/epr");
      vi.stubEnv("NODE_ENV", "production");
      mockDatabase([[], [], [], []]);

      try {
        for (const certId of ["TEST-001", "TEST-002", "TEST-003", "TEST-004"]) {
          await expect(verifyCertificate(certId)).resolves.toMatchObject({
            status: "NOT_FOUND",
          });
        }
        expect(getDbMock).toHaveBeenCalled();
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
      status: "SOURCE_VERIFIED",
      reason:
        "A public processor registry row was found; this is not certificate verification.",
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
        detail: "The imported source record needs review.",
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
        status: "SOURCE_VERIFIED",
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

  it.each([
    ["expired", "EXPIRED", "CERTIFICATE_EXPIRED"],
    ["revoked", "REVOKED", "CERTIFICATE_REVOKED"],
  ] as const)(
    "returns %s certificates with a distinct status",
    async (certificateStatus, status, reasonCode) => {
      mockDatabase([
        [
          {
            ...activeCertificate,
            certificateStatus,
            expiryDate:
              certificateStatus === "expired"
                ? new Date("2025-01-01T00:00:00.000Z")
                : new Date("2027-01-01T00:00:00.000Z"),
          },
        ],
      ]);

      await expect(verifyCertificate("CERT-1")).resolves.toMatchObject({
        status,
        reasonCode,
      });
    },
  );

  it("flags a certificate without a current active CTO", async () => {
    mockDatabase([[activeCertificate], []]);

    await expect(verifyCertificate("CERT-1")).resolves.toMatchObject({
      status: "FLAGGED",
      reason: "The processor's CTO is expired or inactive.",
    });
  });

  it("flags a certificate when GSTIN verification is cancelled", async () => {
    mockDatabase([[activeCertificate], [activeCto]]);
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
      [activeCto],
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
      [activeCto],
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
