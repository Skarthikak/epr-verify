import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDbMock, verifyGstinMock } = vi.hoisted(() => ({
  getDbMock: vi.fn(),
  verifyGstinMock: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ getDb: getDbMock }));
vi.mock("@/lib/gstn", () => ({ verifyGstin: verifyGstinMock }));

import { verifyCertificate } from "@/lib/verify";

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
  externalId: "CERT-1",
  pwpId: "pwp-id",
  quantity: "10",
  recycledContent: "50",
  pwpName: "Processor",
  pwpGstin: "GSTIN-1",
  pwpStatus: "ACTIVE",
  registeredCapacity: "100",
  piboName: "Brand",
};

describe("verifyCertificate flagged paths", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("flags a certificate that does not exist", async () => {
    mockDatabase([[]]);

    await expect(verifyCertificate("MISSING")).resolves.toMatchObject({
      status: "FLAGGED",
      reason: "Certificate not found.",
    });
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

  it("flags a certificate when GSTIN verification is inactive", async () => {
    mockDatabase([[activeCertificate], [{ id: "cto-id" }]]);
    verifyGstinMock.mockResolvedValue({ status: "INACTIVE" });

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
