import type { AdvancedCheckResult } from "./types";

export function checkCtoChain(input: {
  ctoAvailable: boolean;
  totalIntakeKg: number | null;
  certificateQuantityKg: number;
  ctoIssueDate: string | null;
  certificateGeneratedAt: string;
  ctoState: string | null;
  registeredState: string | null;
  issuingBody: string | null;
  knownIssuingBodies: string[];
}): AdvancedCheckResult {
  if (!input.ctoAvailable) {
    return {
      check: "cto_chain",
      status: "unavailable",
      reason: "Digital CTO-chain evidence is unavailable.",
    };
  }
  const generatedAt = new Date(input.certificateGeneratedAt).getTime();
  if (
    input.totalIntakeKg === null ||
    !input.ctoIssueDate ||
    !input.ctoState ||
    !input.registeredState ||
    !input.issuingBody
  ) {
    return {
      check: "cto_chain",
      status: "unavailable",
      reason: "Required CTO intake, date, state, or issuer evidence is missing.",
    };
  }
  if (input.knownIssuingBodies.length === 0) {
    return {
      check: "cto_chain",
      status: "unavailable",
      reason: "No known CTO issuing bodies are configured for comparison.",
    };
  }
  if (input.totalIntakeKg < input.certificateQuantityKg) {
    return {
      check: "cto_chain",
      status: "fail",
      reason: "CTO intake is below the certificate quantity.",
      evidence: { totalIntakeKg: input.totalIntakeKg },
    };
  }
  if (new Date(`${input.ctoIssueDate}T00:00:00Z`).getTime() > generatedAt) {
    return {
      check: "cto_chain",
      status: "fail",
      reason: "CTO evidence post-dates certificate generation.",
    };
  }
  if (input.ctoState.toLowerCase() !== input.registeredState.toLowerCase()) {
    return {
      check: "cto_chain",
      status: "fail",
      reason: "CTO waste-source state does not match the PWP registered state.",
    };
  }
  if (
    !input.knownIssuingBodies.some(
      (issuer) => issuer.toLowerCase() === input.issuingBody!.toLowerCase(),
    )
  ) {
    return {
      check: "cto_chain",
      status: "fail",
      reason: "CTO issuing body is not in the configured known-issuer list.",
    };
  }
  return {
    check: "cto_chain",
    status: "pass",
    reason: "CTO intake, chronology, state, and issuer checks passed.",
  };
}
