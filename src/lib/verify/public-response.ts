import {
  publicVerificationDataSchema,
  verificationResponseSchema,
} from "@/schemas/verification";
import type { VerifyResult } from "@/lib/verify/engine";

const publicCheckReason: Record<string, string> = {
  pass: "No blocking issue was identified by this check.",
  fail: "This check identified a discrepancy requiring review.",
  flag: "This check identified a signal requiring review.",
  pending: "Evidence for this check is not present.",
  warning: "This signal is informational and requires human review.",
  unavailable: "This check could not be completed.",
};

function maskGstin(value: string) {
  const normalized = value.trim().toUpperCase();
  if (normalized.length < 6) return "********";
  return `${normalized.slice(0, 2)}********${normalized.slice(-3)}`;
}

export function toPublicVerificationResponse(result: VerifyResult) {
  const data = result.data
    ? Object.fromEntries(Object.entries(result.data))
    : undefined;

  if (data && typeof data.gstin === "string") {
    data.maskedGstin = maskGstin(data.gstin);
  }
  if (data) {
    delete data.gstin;
    delete data.factCheckNotes;
    delete data.invoiceAuditNote;
  }

  const safeData = data
    ? publicVerificationDataSchema.parse(data)
    : undefined;
  const safeChecks = result.checks?.map((check) => ({
    check: check.check,
    ...(check.name ? { name: check.name } : {}),
    status: check.status,
    reason: publicCheckReason[check.status],
  }));
  const safeReason =
    result.status === "UNAVAILABLE" ? undefined : result.reason?.slice(0, 512);
  const safeMessage =
    result.status === "UNAVAILABLE"
      ? "The verification service is temporarily unavailable."
      : result.status === "NOT_FOUND"
        ? "No matching certificate record was found."
        : undefined;

  return verificationResponseSchema.parse({
    status: result.status,
    ...(result.reasonCode ? { reasonCode: result.reasonCode } : {}),
    ...(result.verificationRunId ? { verificationRunId: result.verificationRunId } : {}),
    ...(result.verifiedAt ? { verifiedAt: result.verifiedAt } : {}),
    ...(safeReason ? { reason: safeReason } : {}),
    ...(safeMessage ? { message: safeMessage } : {}),
    ...(result.hint ? { hint: result.hint.slice(0, 512) } : {}),
    ...(result.notes
      ? { notes: result.notes.slice(0, 32).map((note) => note.slice(0, 256)) }
      : {}),
    ...(result.pendingFields
      ? { pendingFields: result.pendingFields.slice(0, 32) }
      : {}),
    ...(result.stale !== undefined ? { stale: result.stale } : {}),
    ...(safeData ? { data: safeData } : {}),
    ...(safeChecks ? { checks: safeChecks } : {}),
  });
}
