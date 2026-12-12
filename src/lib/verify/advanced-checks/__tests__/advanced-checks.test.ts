import { describe, expect, it } from "vitest";
import { checkBehavioralAnomaly } from "../behavioral-anomaly";
import { checkCapacityPlausibility } from "../capacity-plausibility";
import { checkCrossSourceConsistency } from "../cross-source";
import { checkCtoChain } from "../cto-chain";
import { checkGstIrn } from "../gst-irn";
import { detectNetworkAnomalies } from "../network-anomaly";
import { checkTransferAnomalies } from "../transfer-anomaly";
import type { BehavioralFeatures } from "../types";

const ordinaryFeatures: BehavioralFeatures = {
  dailyIssuanceRate: 10,
  capacityUtilizationPct: 55,
  daysSinceRegistration: 1200,
  ctoToCertRatio: 1.1,
  roundNumberFrequency: 0.1,
  burstScore: 1.2,
};

describe("advanced forgery checks", () => {
  it("fails capacity plausibility when 5,000 kg sales exceed 1,000 kg capacity", () => {
    expect(
      checkCapacityPlausibility({
        registeredCapacityKg: 1000,
        gstInvoiceSalesKg: 5000,
        certificateIssuanceKg: 900,
      }).status,
    ).toBe("fail");
  });

  it("flags a PWP issuing ten times its normal daily rate", () => {
    const population = Array.from({ length: 24 }, (_, index) => ({
      pwpId: `normal-${index}`,
      features: ordinaryFeatures,
    }));
    const result = checkBehavioralAnomaly({
      pwpId: "outlier",
      features: { ...ordinaryFeatures, dailyIssuanceRate: 100 },
      population,
    });
    expect(result.status).toBe("warning");
    expect(result.evidence).toHaveProperty("score");
  });

  it("detects an over-capacity bipartite community and a four-node cycle", () => {
    const result = detectNetworkAnomalies({
      capacities: [
        { pwpId: "p1", capacityKg: 1000 },
        { pwpId: "p2", capacityKg: 1000 },
      ],
      certificates: [
        { pwpId: "p1", piboId: "b1", quantityKg: 1000 },
        { pwpId: "p1", piboId: "b2", quantityKg: 1000 },
        { pwpId: "p2", piboId: "b1", quantityKg: 1000 },
        { pwpId: "p2", piboId: "b2", quantityKg: 1000 },
      ],
    });
    expect(result).toHaveLength(1);
    expect(result[0].ratio).toBe(2);
    expect(result[0].circularCycles).toHaveLength(1);
  });

  it("fails IRN validation on a bad signature", async () => {
    const result = await checkGstIrn({
      irn: "IRN-1",
      pwpGstin: "SELLER",
      piboGstin: "BUYER",
      fetcher: async () => ({
        signatureValid: false,
        sellerGstin: "SELLER",
        buyerGstin: "BUYER",
      }),
    });
    expect(result.status).toBe("fail");
  });

  it("makes cross-source data warnings explicit", () => {
    const results = checkCrossSourceConsistency({
      spcbAddress: "10 Industrial Rd",
      gstAddress: "10 Industrial Road",
      certificateAddress: "Different address",
      inspectionDate: "2024-01-01",
      declaredPlasticUsageKg: 1000,
      certificatesPurchasedKg: 1400,
      now: new Date("2026-01-01T00:00:00Z"),
    });
    expect(results.find((result) => result.check === "cross_source_address")?.status)
      .toBe("warning");
    expect(results.find((result) => result.check === "cross_source_inspection")?.status)
      .toBe("warning");
    expect(results.find((result) => result.check === "cross_source_pibo_usage")?.status)
      .toBe("warning");
  });

  it("detects rapid repeated transfers", () => {
    const now = new Date("2026-12-12T12:00:00Z");
    const result = checkTransferAnomalies(
      Array.from({ length: 4 }, (_, index) => ({
        certId: "CERT-1",
        fromPiboId: `from-${index}`,
        toPiboId: `to-${index}`,
        quantityKg: 100,
        transferredAt: new Date(now.getTime() - index * 60_000).toISOString(),
        certificateGeneratedAt: new Date(now.getTime() - 3_600_000).toISOString(),
        destinationRegisteredAt: new Date(now.getTime() - 40 * 86_400_000).toISOString(),
      })),
      now,
    );
    expect(result.status).toBe("warning");
    expect(result.evidence).toMatchObject({
      findings: ["transfer_within_48h", "new_destination", "ping_pong_transfer"],
    });
  });

  it("fails when CTO dates are after certificate generation", () => {
    expect(
      checkCtoChain({
        ctoAvailable: true,
        totalIntakeKg: 2000,
        certificateQuantityKg: 1000,
        ctoIssueDate: "2026-12-02",
        certificateGeneratedAt: "2026-12-01T00:00:00Z",
        ctoState: "Tamil Nadu",
        registeredState: "Tamil Nadu",
        issuingBody: "SPCB",
        knownIssuingBodies: ["SPCB"],
      }).status,
    ).toBe("fail");
  });
});
