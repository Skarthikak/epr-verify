export type AdvancedCheckStatus =
  | "pass"
  | "fail"
  | "flag"
  | "pending"
  | "warning"
  | "unavailable";

export type AdvancedCheckResult = {
  check: string;
  status: AdvancedCheckStatus;
  reason: string;
  name?: string;
  detail?: string;
  evidence?: string | Record<string, unknown>;
};

export type BehavioralFeatures = {
  dailyIssuanceRate: number;
  capacityUtilizationPct: number;
  daysSinceRegistration: number;
  ctoToCertRatio: number;
  roundNumberFrequency: number;
  burstScore: number;
};
