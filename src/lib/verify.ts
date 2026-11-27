import { and, eq, gte, lte, sql } from "drizzle-orm";
import type { VerificationResult } from "@/lib/contracts";
import { getDb } from "@/lib/db";
import { auditLog, certificates, ctos, pibos, pwps } from "@/lib/schema";
import { verifyGstin } from "@/lib/gstn";

type VerificationData = {
  piboName: string;
  recycledContent: string;
};

type FailureCode = Extract<
  VerificationResult,
  { status: "FLAGGED" }
>["reason"]["code"];

function flagged(
  code: FailureCode,
  message: string,
  data?: VerificationData,
): VerificationResult {
  return {
    status: "FLAGGED",
    reason: { code, message },
    ...(data ? { data } : {}),
  };
}

async function recordResult(
  entityId: string | null,
  result: VerificationResult,
) {
  const db = getDb();
  await db.insert(auditLog).values({
    entityId,
    entityTable: "certificates",
    action:
      result.status === "VERIFIED"
        ? "verification_verified"
        : `verification_flagged:${result.reason.code}`,
    user: null,
  });
  return result;
}

export async function verifyCertificate(
  certId: string,
): Promise<VerificationResult> {
  const db = getDb();
  const matches = await db
    .select({
      id: certificates.id,
      pwpId: certificates.pwpId,
      piboId: certificates.piboId,
      recycledContent: certificates.recycledContent,
      pwpName: pwps.name,
      pwpGstin: pwps.gstin,
      pwpStatus: pwps.status,
      registeredCapacity: pwps.registeredCapacity,
      piboName: pibos.name,
    })
    .from(certificates)
    .leftJoin(pwps, eq(certificates.pwpId, pwps.id))
    .leftJoin(pibos, eq(certificates.piboId, pibos.id))
    .where(eq(certificates.externalId, certId))
    .limit(2);

  if (matches.length === 0) {
    return recordResult(
      null,
      flagged("CERTIFICATE_NOT_FOUND", "No certificate matches that reference."),
    );
  }

  if (matches.length > 1) {
    return recordResult(
      matches[0].id,
      flagged(
        "DUPLICATE_EXTERNAL_ID",
        "More than one certificate uses this external reference.",
      ),
    );
  }

  const certificate = matches[0];
  const data =
    certificate.piboName === null
      ? undefined
      : {
          piboName: certificate.piboName,
          recycledContent: certificate.recycledContent,
        };

  if (!data) {
    return recordResult(
      certificate.id,
      flagged(
        "PIBO_RECORD_INCOMPLETE",
        "The certificate is missing its PIBO record.",
      ),
    );
  }

  if (
    !certificate.pwpName ||
    !certificate.pwpGstin ||
    certificate.pwpStatus?.toUpperCase() !== "ACTIVE"
  ) {
    return recordResult(
      certificate.id,
      flagged(
        "PROCESSOR_INACTIVE",
        "The listed processor is missing or is not active.",
        data,
      ),
    );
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
    return recordResult(
      certificate.id,
      flagged(
        "CTO_NOT_CURRENT",
        "No active Consent to Operate is valid for the listed processor.",
        data,
      ),
    );
  }

  const gstinResult = await verifyGstin(certificate.pwpGstin);
  if (gstinResult.status.trim().toUpperCase() !== "ACTIVE") {
    return recordResult(
      certificate.id,
      flagged(
        "GSTIN_INACTIVE",
        "The processor GSTIN is not active in the GST registration records.",
        data,
      ),
    );
  }

  const windowStart = new Date();
  windowStart.setUTCFullYear(windowStart.getUTCFullYear() - 1);
  const [capacityCheck] = await db
    .select({
      exceedsCapacity: sql<boolean>`coalesce(sum(${certificates.quantity}), 0) > ${certificate.registeredCapacity}`,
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
    return recordResult(
      certificate.id,
      flagged(
        "CAPACITY_EXCEEDED",
        "Certificates issued in the trailing 12 months exceed registered processing capacity.",
        data,
      ),
    );
  }

  return recordResult(certificate.id, { status: "VERIFIED", data });
}
