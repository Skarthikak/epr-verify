import type { AdvancedCheckResult } from "./types";

function normalizeAddress(value: string): string {
  const expansions: Record<string, string> = {
    rd: "road",
    st: "street",
    nr: "near",
    ind: "industrial",
    estate: "estate",
  };
  return value
    .toLowerCase()
    .replace(/[.,#/-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => expansions[part] ?? part)
    .join("");
}

function similarity(left: string, right: string): number {
  if (left === right) return 1;
  if (!left || !right) return 0;
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        previous + (left[i - 1] === right[j - 1] ? 0 : 1),
      );
      previous = current;
    }
  }
  return 1 - row[right.length] / Math.max(left.length, right.length);
}

export function checkCrossSourceConsistency(input: {
  spcbAddress: string | null;
  gstAddress: string | null;
  certificateAddress: string | null;
  inspectionDate: string | null;
  declaredPlasticUsageKg: number | null;
  certificatesPurchasedKg: number | null;
  now?: Date;
}): AdvancedCheckResult[] {
  const results: AdvancedCheckResult[] = [];
  const addresses = [
    input.spcbAddress,
    input.gstAddress,
    input.certificateAddress,
  ].filter((value): value is string => Boolean(value));
  if (addresses.length < 2) {
    results.push({
      check: "cross_source_address",
      status: "unavailable",
      reason: "At least two independent addresses are required for comparison.",
    });
  } else {
    const normalized = addresses.map(normalizeAddress);
    const minimumMatch = Math.min(
      ...normalized.slice(1).map((address) => similarity(normalized[0], address)),
    );
    results.push({
      check: "cross_source_address",
      status: minimumMatch >= 0.85 ? "pass" : "warning",
      reason:
        minimumMatch >= 0.85
          ? "Available registered addresses are consistent."
          : "Registered addresses differ across available sources.",
      evidence: { similarity: minimumMatch },
    });
  }

  if (!input.inspectionDate) {
    results.push({
      check: "cross_source_inspection",
      status: "unavailable",
      reason: "SPCB inspection date is unavailable.",
    });
  } else {
    const ageDays =
      ((input.now ?? new Date()).getTime() -
        new Date(`${input.inspectionDate}T00:00:00Z`).getTime()) /
      86_400_000;
    results.push({
      check: "cross_source_inspection",
      status: ageDays > 365 ? "warning" : "pass",
      reason:
        ageDays > 365
          ? "The latest recorded SPCB inspection is over 12 months old."
          : "The latest recorded SPCB inspection is current.",
      evidence: { ageDays },
    });
  }

  if (
    input.declaredPlasticUsageKg === null ||
    input.certificatesPurchasedKg === null
  ) {
    results.push({
      check: "cross_source_pibo_usage",
      status: "unavailable",
      reason: "PIBO annual usage or purchased certificate totals are unavailable.",
    });
  } else {
    const warning =
      input.certificatesPurchasedKg > input.declaredPlasticUsageKg * 1.3;
    results.push({
      check: "cross_source_pibo_usage",
      status: warning ? "warning" : "pass",
      reason: warning
        ? "Purchased certificate volume exceeds declared plastic usage by over 30%."
        : "Purchased certificates are consistent with declared plastic usage.",
      evidence: {
        declaredPlasticUsageKg: input.declaredPlasticUsageKg,
        certificatesPurchasedKg: input.certificatesPurchasedKg,
      },
    });
  }
  return results;
}
