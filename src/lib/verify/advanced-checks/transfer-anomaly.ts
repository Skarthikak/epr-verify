import type { AdvancedCheckResult } from "./types";

export type TransferRecord = {
  certId: string;
  fromPiboId: string;
  toPiboId: string;
  quantityKg: number;
  transferredAt: string;
  certificateGeneratedAt: string;
  destinationRegisteredAt: string | null;
};

export function checkTransferAnomalies(
  transfers: TransferRecord[],
  now = new Date(),
): AdvancedCheckResult {
  if (transfers.length === 0) {
    return {
      check: "transfer_anomaly",
      status: "unavailable",
      reason: "Certificate transfer records are unavailable.",
    };
  }
  const recent = transfers.filter(
    (record) => {
      const transferredAt = new Date(record.transferredAt).getTime();
      return (
        transferredAt <= now.getTime() &&
        now.getTime() - transferredAt <= 90 * 86_400_000
      );
    },
  );
  const dailyCutoff = now.getTime() - 86_400_000;
  const lastDay = recent.filter(
    (record) => new Date(record.transferredAt).getTime() >= dailyCutoff,
  );
  const baseline = recent
    .filter((record) => new Date(record.transferredAt).getTime() < dailyCutoff)
    .reduce((sum, record) => sum + record.quantityKg, 0) / 89;
  const findings = new Set<string>();
  if (
    baseline > 0 &&
    lastDay.reduce((sum, record) => sum + record.quantityKg, 0) > baseline * 3
  ) {
    findings.add("bulk_transfer");
  }
  for (const record of recent) {
    const ageHours =
      (new Date(record.transferredAt).getTime() -
        new Date(record.certificateGeneratedAt).getTime()) /
      3_600_000;
    if (ageHours >= 0 && ageHours < 48) findings.add("transfer_within_48h");
    const destinationAge = record.destinationRegisteredAt
      ? now.getTime() - new Date(record.destinationRegisteredAt).getTime()
      : null;
    if (
      destinationAge !== null &&
      destinationAge >= 0 &&
      destinationAge < 60 * 86_400_000
    ) {
      findings.add("new_destination");
    }
  }
  const perCertificate = new Map<string, number>();
  for (const record of recent) {
    perCertificate.set(record.certId, (perCertificate.get(record.certId) ?? 0) + 1);
  }
  if ([...perCertificate.values()].some((count) => count > 3)) {
    findings.add("ping_pong_transfer");
  }
  return {
    check: "transfer_anomaly",
    status: findings.size > 0 ? "warning" : "pass",
    reason:
      findings.size > 0
        ? "Recent certificate transfers match one or more anomaly patterns."
        : "No transfer anomaly pattern detected.",
    evidence: { findings: [...findings], recentTransferCount: recent.length },
  };
}
