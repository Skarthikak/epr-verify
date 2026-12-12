export type AdvancedCheckStatus =
  | "pass"
  | "fail"
  | "warning"
  | "unavailable";

export type AdvancedCheckResult = {
  check: string;
  status: AdvancedCheckStatus;
  reason: string;
  evidence?: Record<string, unknown>;
};

export type BehavioralFeatures = {
  dailyIssuanceRate: number;
  capacityUtilizationPct: number;
  daysSinceRegistration: number;
  ctoToCertRatio: number;
  roundNumberFrequency: number;
  burstScore: number;
};
