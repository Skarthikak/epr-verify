import type { AdvancedCheckResult } from "./types";

export function checkCapacityPlausibility(input: {
  registeredCapacityKg: number | null;
  gstInvoiceSalesKg: number | null;
  certificateIssuanceKg: number | null;
}): AdvancedCheckResult {
  const { registeredCapacityKg, gstInvoiceSalesKg, certificateIssuanceKg } =
    input;

  if (
    registeredCapacityKg === null ||
    gstInvoiceSalesKg === null ||
    certificateIssuanceKg === null
  ) {
    return {
      check: "capacity_plausibility",
      status: "unavailable",
      reason: "GST e-invoice sales or registered capacity data is unavailable.",
    };
  }
  if (
    !Number.isFinite(registeredCapacityKg) ||
    !Number.isFinite(gstInvoiceSalesKg) ||
    !Number.isFinite(certificateIssuanceKg) ||
    registeredCapacityKg <= 0 ||
    gstInvoiceSalesKg < 0 ||
    certificateIssuanceKg < 0
  ) {
    return {
      check: "capacity_plausibility",
      status: "unavailable",
      reason: "Capacity plausibility inputs are invalid.",
    };
  }

  const evidence = {
    registeredCapacityKg,
    gstInvoiceSalesKg,
    certificateIssuanceKg,
  };
  if (gstInvoiceSalesKg > registeredCapacityKg * 1.2) {
    return {
      check: "capacity_plausibility",
      status: "fail",
      reason: "GST invoice sales exceed registered capacity by more than 20%.",
      evidence,
    };
  }
  if (
    gstInvoiceSalesKg < registeredCapacityKg * 0.1 &&
    certificateIssuanceKg > registeredCapacityKg * 0.8
  ) {
    return {
      check: "capacity_plausibility",
      status: "warning",
      reason:
        "Certificate issuance is high relative to reported GST invoice sales.",
      evidence,
    };
  }
  return {
    check: "capacity_plausibility",
    status: "pass",
    reason: "GST invoice sales are plausible against registered capacity.",
    evidence,
  };
}
