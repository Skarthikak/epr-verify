import { and, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { verifyGstin } from "@/lib/gstn";
import { auditLog, certificates, ctos, pibos, pwps } from "@/lib/schema";

export type VerifyResult = {
  status: "VERIFIED" | "FLAGGED";
  reason?: string;
  data?: object;
};

type Evaluation = {
  entityId: string | null;
  result: VerifyResult;
};

async function evaluateCertificate(
  certId: string,
): Promise<Evaluation> {
  const db = getDb();
  const [certificate] = await db
    .select({
      id: certificates.id,
      externalId: certificates.externalId,
      pwpId: certificates.pwpId,
      quantity: certificates.quantity,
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
    .limit(1);

  if (!certificate) {
    return {
      entityId: null,
      result: { status: "FLAGGED", reason: "Certificate not found." },
    };
  }

  const data =
    certificate.piboName === null
      ? undefined
      : {
          piboName: certificate.piboName,
          recycledContent: certificate.recycledContent,
        };
  const flagged = (reason: string): Evaluation => ({
    entityId: certificate.id,
    result: { status: "FLAGGED", reason, ...(data ? { data } : {}) },
  });

  if (
    !certificate.pwpName ||
    !certificate.pwpGstin ||
    certificate.pwpStatus?.toUpperCase() !== "ACTIVE"
  ) {
    return flagged("The processor is not active.");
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
    return flagged("The processor's CTO is expired or inactive.");
  }

  const gstin = await verifyGstin(certificate.pwpGstin);
  if (gstin.status.trim().toUpperCase() !== "ACTIVE") {
    return flagged("The processor's GSTIN is not active.");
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
    return flagged(
      "Certificates issued in the last 12 months exceed registered capacity.",
    );
  }

  const duplicateIds = await db
    .select({ id: certificates.id })
    .from(certificates)
    .where(eq(certificates.externalId, certificate.externalId))
    .limit(2);

  if (duplicateIds.length > 1) {
    return flagged("The external certificate ID is duplicated.");
  }

  if (!data) {
    return flagged("The certificate has no associated PIBO record.");
  }

  return {
    entityId: certificate.id,
    result: { status: "VERIFIED", data },
  };
}

async function writeAuditEntry(
  entityId: string | null,
  action: string,
) {
  await getDb().insert(auditLog).values({
    entityId,
    entityTable: "certificates",
    action,
    user: null,
  });
}

export async function verifyCertificate(
  certId: string,
): Promise<VerifyResult> {
  let evaluation: Evaluation;

  try {
    evaluation = await evaluateCertificate(certId);
  } catch (error) {
    await writeAuditEntry(null, "verification_error");
    throw error;
  }

  const { result } = evaluation;
  const action =
    result.status === "VERIFIED"
      ? "verification_verified"
      : `verification_flagged:${result.reason ?? "unknown"}`;

  await writeAuditEntry(evaluation.entityId, action);
  return result;
}
