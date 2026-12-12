import { checkBehavioralAnomaly, type BehavioralSample } from "./behavioral-anomaly";
import { checkCapacityPlausibility } from "./capacity-plausibility";
import { checkCrossSourceConsistency } from "./cross-source";
import { checkCtoChain } from "./cto-chain";
import { checkGstIrnWithCache } from "./gst-irn-adapter";
import { checkTransferAnomalies, type TransferRecord } from "./transfer-anomaly";
import type { AdvancedCheckResult } from "./types";

export type CertificateAdvancedContext = {
  pwpId: string;
  certificateId: string;
  piboGstin: string | null;
  pwpGstin: string;
  registeredCapacityKg: number | null;
  gstInvoiceSalesKg: number | null;
  certificateIssuanceKg: number;
  certificateQuantityKg: number;
  invoiceIrn: string | null;
  behavioralFeatures: import("./types").BehavioralFeatures;
  behavioralPopulation: BehavioralSample[];
  spcbAddress: string | null;
  gstAddress: string | null;
  certificateAddress: string | null;
  inspectionDate: string | null;
  declaredPlasticUsageKg: number | null;
  certificatesPurchasedKg: number | null;
  transfers: TransferRecord[];
  ctoAvailable: boolean;
  ctoTotalIntakeKg: number | null;
  ctoIssueDate: string | null;
  certificateGeneratedAt: string;
  ctoState: string | null;
  registeredState: string | null;
  ctoIssuingBody: string | null;
  knownCtoIssuingBodies: string[];
};

function combineCrossSource(
  results: AdvancedCheckResult[],
): AdvancedCheckResult {
  const statuses = results.map((result) => result.status);
  const status = statuses.includes("warning")
    ? "warning"
    : statuses.includes("fail")
      ? "fail"
      : statuses.every((value) => value === "unavailable")
        ? "unavailable"
        : "pass";
  return {
    check: "cross_source_consistency",
    status,
    reason: results
      .filter((result) => result.status === "warning" || result.status === "fail")
      .map((result) => result.reason)
      .join(" ") || "Available cross-source records are consistent.",
    evidence: { checks: results },
  };
}

export async function evaluateAdvancedChecks(
  input: CertificateAdvancedContext,
): Promise<AdvancedCheckResult[]> {
  const crossSource = checkCrossSourceConsistency({
    spcbAddress: input.spcbAddress,
    gstAddress: input.gstAddress,
    certificateAddress: input.certificateAddress,
    inspectionDate: input.inspectionDate,
    declaredPlasticUsageKg: input.declaredPlasticUsageKg,
    certificatesPurchasedKg: input.certificatesPurchasedKg,
  });
  return [
    checkCapacityPlausibility({
      registeredCapacityKg: input.registeredCapacityKg,
      gstInvoiceSalesKg: input.gstInvoiceSalesKg,
      certificateIssuanceKg: input.certificateIssuanceKg,
    }),
    checkBehavioralAnomaly({
      pwpId: input.pwpId,
      features: input.behavioralFeatures,
      population: input.behavioralPopulation,
    }),
    {
      check: "network_anomaly",
      status: "unavailable",
      reason: "Network anomaly detection is calculated by the batch job only.",
    },
    await checkGstIrnWithCache({
      irn: input.invoiceIrn,
      pwpGstin: input.pwpGstin,
      piboGstin: input.piboGstin ?? "",
    }),
    combineCrossSource(crossSource),
    checkTransferAnomalies(input.transfers),
    checkCtoChain({
      ctoAvailable: input.ctoAvailable,
      totalIntakeKg: input.ctoTotalIntakeKg,
      certificateQuantityKg: input.certificateQuantityKg,
      ctoIssueDate: input.ctoIssueDate,
      certificateGeneratedAt: input.certificateGeneratedAt,
      ctoState: input.ctoState,
      registeredState: input.registeredState,
      issuingBody: input.ctoIssuingBody,
      knownIssuingBodies: input.knownCtoIssuingBodies,
    }),
  ];
}
