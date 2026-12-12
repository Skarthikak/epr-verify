export type VerificationVerdict = "verified" | "flagged" | "unavailable";

export type VerificationCheckResult = {
  check: string;
  status: "passed" | "failed" | "unavailable" | "not_run";
  detail?: string;
};
