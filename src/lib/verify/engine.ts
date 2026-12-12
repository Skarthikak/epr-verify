import { and, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { verifyGstin } from "@/lib/adapters/real";
import { findMockCertificate } from "@/lib/adapters/mock";
import { appendAuditEntry } from "@/lib/security/audit-logger";
import { logServerError } from "@/lib/security/request";
import {
  VERIFICATION_CHECKS,
  type VerificationCheck,
} from "@/lib/verify/checks";
import {
  certificates,
  ctos,
  pibos,
  pwpRecords,
  pwps,
  verificationRuns,
} from "@/lib/schema";

export type VerifyResult = {
  status: "VERIFIED" | "FLAGGED" | "UNAVAILABLE";
  reason?: string;
  data?: object;
};

type Evaluation = {
  entityId: string | null;
  result: VerifyResult;
  failedCheck?: VerificationCheck;
};

const demoAuditLog: Array<{ entityId: string | null; action: string }> = [];

async function evaluateDemoCertificate(certId: string): Promise<Evaluation> {
  const certificate = findMockCertificate(certId);

  if (!certificate) {
    return {
      entityId: null,
      result: { status: "FLAGGED", reason: "CERT_NOT_FOUND" },
    };
  }

  const flagged = (reason: string): Evaluation => ({
    entityId: certificate.certId,
    result: { status: "FLAGGED", reason, data: certificate },
  });

  if (certificate.ctoStatus !== "ACTIVE") {
    return flagged("CTO_EXPIRED");
  }

  if (certificate.gstStatus !== "ACTIVE") {
    return flagged("GSTIN_INACTIVE");
  }

  if (certificate.issuedLast12MonthsMT > certificate.registeredCapacityMT) {
    return flagged("CAPACITY_EXCEEDED");
  }

  if (certificate.monthlyPowerKwh / certificate.claimedBatchMT < 350) {
    return flagged("POWER_CONSUMPTION_ANOMALY");
  }

  return {
    entityId: certificate.certId,
    result: { status: "VERIFIED", data: certificate },
  };
}

async function evaluateCertificate(
  certId: string,
): Promise<Evaluation> {
  const db = getDb();
  const [certificate] = await db
    .select({
      id: certificates.id,
      certId: certificates.certId,
      certificateStatus: certificates.status,
      pwpId: certificates.pwpId,
      quantityKg: certificates.quantityKg,
      recycledContent: certificates.recycledContent,
      pwpName: pwps.name,
      pwpGstin: pwps.gstin,
      pwpStatus: pwps.status,
      registeredCapacityKg: pwpRecords.registeredCapacityKg,
      pwpRecordId: pwpRecords.id,
      piboName: pibos.name,
    })
    .from(certificates)
    .leftJoin(pwps, eq(certificates.pwpId, pwps.id))
    .leftJoin(pwpRecords, eq(pwpRecords.pwpId, pwps.id))
    .leftJoin(pibos, eq(certificates.piboId, pibos.id))
    .where(eq(certificates.certId, certId))
    .limit(1);

  if (!certificate) {
    return {
      entityId: null,
      result: { status: "FLAGGED", reason: "Certificate not found." },
      failedCheck: "certificate_registry",
    };
  }

  const data =
    certificate.piboName === null
      ? undefined
      : {
          piboName: certificate.piboName,
          recycledContent: certificate.recycledContent,
        };
  const flagged = (
    reason: string,
    failedCheck: VerificationCheck,
  ): Evaluation => ({
    entityId: certificate.id,
    result: { status: "FLAGGED", reason, ...(data ? { data } : {}) },
    failedCheck,
  });

  if (
    certificate.certificateStatus !== "active" ||
    !certificate.piboName
  ) {
    return flagged(
      "The certificate registry record is inactive or incomplete.",
      "certificate_registry",
    );
  }

  if (
    !certificate.pwpName ||
    !certificate.pwpGstin ||
    !certificate.pwpRecordId ||
    certificate.registeredCapacityKg === null ||
    certificate.pwpStatus?.toUpperCase() !== "ACTIVE"
  ) {
    return flagged("The processor is not active.", "pwp_registration");
  }

  const today = new Date().toISOString().slice(0, 10);
  const [currentCto] = await db
    .select({ id: ctos.id })
    .from(ctos)
    .where(
      and(
        eq(ctos.pwpId, certificate.pwpId),
        eq(ctos.status, "ACTIVE"),
        lte(ctos.issueDate, today),
        gte(ctos.expiryDate, today),
      ),
    )
    .limit(1);

  if (!currentCto) {
    return flagged("The processor's CTO is expired or inactive.", "spcb_consent");
  }

  let gstin: Awaited<ReturnType<typeof verifyGstin>>;
  try {
    gstin = await verifyGstin(certificate.pwpGstin);
  } catch (error) {
    logServerError("GSTIN provider verification unavailable", error);
    return {
      entityId: certificate.id,
      failedCheck: "gstin_status",
      result: {
        status: "UNAVAILABLE",
        reason: "GSTIN registry verification is unavailable.",
        ...(data ? { data } : {}),
      },
    };
  }
  if (gstin.status.trim().toUpperCase() !== "ACTIVE") {
    return flagged("The processor's GSTIN is not active.", "gstin_status");
  }

  const windowStart = new Date();
  windowStart.setUTCFullYear(windowStart.getUTCFullYear() - 1);
  const [capacityCheck] = await db
    .select({
      exceedsCapacity: sql<boolean>`coalesce(sum(${certificates.quantityKg}), 0) > ${certificate.registeredCapacityKg}`,
    })
    .from(certificates)
    .where(
      and(
        eq(certificates.pwpId, certificate.pwpId),
        gte(certificates.issueDate, windowStart),
        lte(certificates.issueDate, new Date()),
      ),
    );

  if (capacityCheck.exceedsCapacity) {
    return flagged(
      "Certificates issued in the last 12 months exceed registered capacity.",
      "annual_capacity",
    );
  }

  const duplicateIds = await db
    .select({ id: certificates.id })
    .from(certificates)
    .where(eq(certificates.certId, certificate.certId))
    .limit(2);

  if (duplicateIds.length > 1) {
    return flagged("The external certificate ID is duplicated.", "duplicate_certificate");
  }

  return {
    entityId: certificate.id,
    result: { status: "VERIFIED", data },
  };
}

export async function verifyCertificate(
  certId: string,
): Promise<VerifyResult> {
  const isDemoMode =
    !process.env.DATABASE_URL && process.env.NODE_ENV !== "test";

  if (isDemoMode) {
    const evaluation = await evaluateDemoCertificate(certId);
    const action =
      evaluation.result.status === "VERIFIED"
        ? "verification_verified"
        : `verification_flagged:${evaluation.result.reason ?? "unknown"}`;
    demoAuditLog.push({
      entityId: evaluation.entityId,
      action,
    });
    return evaluation.result;
  }

  let evaluation: Evaluation;

  try {
    evaluation = await evaluateCertificate(certId);
  } catch (error) {
    await appendAuditEntry({
      action: "verification_error",
      targetTable: "certificates",
      targetId: certId,
    });
    throw error;
  }

  const { result } = evaluation;
  const action =
    result.status === "VERIFIED"
      ? "verification_verified"
      : result.status === "UNAVAILABLE"
        ? "verification_unavailable"
        : `verification_flagged:${result.reason ?? "unknown"}`;

  const verdict =
    result.status === "VERIFIED"
      ? "verified"
      : result.status === "UNAVAILABLE"
        ? "unavailable"
        : "flagged";
  await getDb()
    .insert(verificationRuns)
    .values({
      certId,
      initiatedBy: null,
      checkResults: {
        status: result.status,
        checks: VERIFICATION_CHECKS.map((check, index) => {
          const failedIndex = evaluation.failedCheck
            ? VERIFICATION_CHECKS.indexOf(evaluation.failedCheck)
            : -1;
          return {
            check,
            status:
              failedIndex === -1 || index < failedIndex
                ? "passed"
                : index === failedIndex
                  ? result.status === "UNAVAILABLE"
                    ? "unavailable"
                    : "failed"
                  : "not_run",
          };
        }),
        ...(result.reason ? { reason: result.reason } : {}),
      },
      verdict,
    });
  await appendAuditEntry({
    action,
    targetTable: "certificates",
    targetId: evaluation.entityId ?? certId,
    newValues: {
      certId,
      verdict,
      ...(result.reason ? { reason: result.reason } : {}),
    },
  });
  return result;
}
