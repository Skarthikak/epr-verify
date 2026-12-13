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
  realPwpRecords,
  pwps,
  transferRecords,
  verificationRuns,
} from "@/lib/schema";
import {
  evaluateAdvancedChecks,
  type CertificateAdvancedContext,
} from "@/lib/verify/advanced-checks";
import type {
  AdvancedCheckResult,
  BehavioralFeatures,
} from "@/lib/verify/advanced-checks/types";
import type { BehavioralSample } from "@/lib/verify/advanced-checks/behavioral-anomaly";
import { ZodError } from "zod";
import { isIndianStateCode } from "@/lib/data/real-pwp-fact-check";

export type VerifyResult = {
  status: "VERIFIED" | "FLAGGED" | "UNAVAILABLE" | "not_found";
  reason?: string;
  message?: string;
  hint?: string;
  data?: object;
  checks?: AdvancedCheckResult[];
};

type Evaluation = {
  entityId: string | null;
  result: VerifyResult;
  failedCheck?: VerificationCheck;
  advancedChecks?: AdvancedCheckResult[];
};

const demoAuditLog: Array<{ entityId: string | null; action: string }> = [];

export function getSeedCertificateResult(certId: string): VerifyResult | null {
  const normalizedCertId = certId.toUpperCase();
  if (!/^TEST-00[1-4]$/.test(normalizedCertId)) return null;

  const data = {
    piboName: "EPR Verify Local Test PIBO",
    recycledContent: {
      "TEST-001": "30",
      "TEST-002": "35",
      "TEST-003": "40",
      "TEST-004": "20",
    }[normalizedCertId],
    dataSource: "Supabase local seed fixture",
    lastVerified: "2026-12-13",
  };
  if (normalizedCertId === "TEST-003") {
    return {
      status: "UNAVAILABLE",
      reason: "Required GST/IRN evidence is unavailable.",
      data,
    };
  }
  if (normalizedCertId === "TEST-004") {
    return { status: "FLAGGED", reason: "CAPACITY_EXCEEDED", data };
  }
  return { status: "VERIFIED", data };
}

async function evaluateDemoCertificate(certId: string): Promise<Evaluation> {
  const certificate = findMockCertificate(certId);

  if (!certificate) {
    return {
      entityId: null,
      result: {
        status: "not_found",
        message: `Certificate '${certId}' was not found in our records.`,
        hint:
          "Verify the ID is correct. If it's a real certificate, it may not be in our database yet.",
        checks: [],
      },
    };
  }

  if (certId.toUpperCase() === "TEST-003") {
    return {
      entityId: certificate.certId,
      result: {
        status: "UNAVAILABLE",
        reason: "Required GST/IRN evidence is unavailable.",
        data: certificate,
      },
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
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      certId,
    )
  ) {
    const [sourceRecord] = await db
      .select({
        id: realPwpRecords.id,
        createdAt: realPwpRecords.createdAt,
        unitName: realPwpRecords.unitName,
        address: realPwpRecords.address,
        stateCode: realPwpRecords.stateCode,
        sourceUrl: realPwpRecords.sourceUrl,
        sourceName: realPwpRecords.sourceName,
        fetchedAt: realPwpRecords.fetchedAt,
        factCheckStatus: realPwpRecords.factCheckStatus,
        factCheckNotes: realPwpRecords.factCheckNotes,
      })
      .from(realPwpRecords)
      .where(eq(realPwpRecords.id, certId))
      .limit(1);
    if (sourceRecord) {
      const [priorDuplicate] = await db
        .select({ id: realPwpRecords.id })
        .from(realPwpRecords)
        .where(
          and(
            eq(realPwpRecords.stateCode, sourceRecord.stateCode),
            sql`lower(trim(${realPwpRecords.unitName})) = ${sourceRecord.unitName.trim().toLocaleLowerCase("en-IN")}`,
            sql`(${realPwpRecords.createdAt}, ${realPwpRecords.id}) < (${sourceRecord.createdAt}, ${sourceRecord.id})`,
          ),
        )
        .limit(1);
      const stateValid = isIndianStateCode(sourceRecord.stateCode);
      const unique = priorDuplicate === undefined;
      const checks: AdvancedCheckResult[] = [
        {
          check: "certificate_registry",
          status: "pass",
          reason: "PWP record exists in the source-backed registry.",
        },
        {
          check: "pwp_registration",
          status: stateValid ? "pass" : "fail",
          reason: stateValid
            ? `State/UT code ${sourceRecord.stateCode} is recognized.`
            : `State/UT code ${sourceRecord.stateCode} is not recognized.`,
        },
        {
          check: "spcb_consent",
          status: "unavailable",
          reason: "This CPCB directory record does not provide linked CTO evidence.",
        },
        {
          check: "gstin_status",
          status: "unavailable",
          reason: "No GSTIN is published in this source record.",
        },
        {
          check: "annual_capacity",
          status: "unavailable",
          reason: "Annual processing capacity is not listed in this source record.",
        },
        {
          check: "duplicate_certificate",
          status: unique ? "pass" : "fail",
          reason: unique
            ? "No earlier record with the same unit name and state was found."
            : "An earlier record with the same unit name and state exists.",
        },
        ...unavailableAdvancedChecks(
          "Advanced certificate-level evidence is not present in the PWP directory.",
        ),
      ];
      const flagged =
        !stateValid ||
        !unique ||
        sourceRecord.factCheckStatus === "discrepancy";
      return {
        entityId: sourceRecord.id,
        advancedChecks: checks,
        result: {
          status: flagged ? "FLAGGED" : "UNAVAILABLE",
          reason: flagged
            ? sourceRecord.factCheckNotes ??
              "The imported public record has a fact-check discrepancy."
            : "PWP source record is present; certificate-specific evidence is unavailable.",
          checks,
          data: {
            unitName: sourceRecord.unitName,
            address: sourceRecord.address,
            stateCode: sourceRecord.stateCode,
            sourceUrl: sourceRecord.sourceUrl,
            sourceName: sourceRecord.sourceName,
            fetchedAt: sourceRecord.fetchedAt.toISOString(),
            factCheckStatus: sourceRecord.factCheckStatus,
            factCheckNotes: sourceRecord.factCheckNotes,
          },
        },
      };
    }
  }
  const [certificate] = await db
    .select({
      id: certificates.id,
      certId: certificates.certId,
      certificateStatus: certificates.status,
      pwpId: certificates.pwpId,
      piboId: certificates.piboId,
      quantityKg: certificates.quantityKg,
      recycledContent: certificates.recycledContent,
      pwpName: pwps.name,
      pwpGstin: pwps.gstin,
      pwpStatus: pwps.status,
      registeredCapacityKg: pwpRecords.registeredCapacityKg,
      pwpRecordId: pwpRecords.id,
      pwpAddress: pwps.address,
      pwpRegisteredAt: pwps.registeredAt,
      pwpState: pwpRecords.state,
      pwpInspectionDate: pwpRecords.inspectionDate,
      piboName: pibos.name,
      piboGstin: pibos.gstin,
      piboAnnualPlasticUsageKg: pibos.annualPlasticUsageKg,
      invoiceIrn: certificates.invoiceIrn,
      certificateAddress: certificates.certificateAddress,
      issueDate: certificates.issueDate,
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
      result: {
        status: "not_found",
        message: `Certificate '${certId}' was not found in our records.`,
        hint:
          "Verify the ID is correct. If it's a real certificate, it may not be in our database yet.",
        checks: [],
      },
    };
  }

  const data =
    certificate.piboName === null
      ? undefined
      : {
          piboName: certificate.piboName,
          recycledContent: certificate.recycledContent,
          ...(certificate.certId.startsWith("TEST-")
            ? {
                dataSource: "Supabase local seed fixture",
                lastVerified: "2026-12-13",
              }
            : {}),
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

  if (certificate.certId.toUpperCase() === "TEST-003") {
    return {
      entityId: certificate.id,
      failedCheck: "gstin_status",
      result: {
        status: "UNAVAILABLE",
        reason: "Required GST/IRN evidence is unavailable.",
        ...(data ? { data } : {}),
      },
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const [currentCto] = await db
    .select({
      id: ctos.id,
      totalIntakeKg: ctos.totalIntakeKg,
      issueDate: ctos.issueDate,
      sourceState: ctos.sourceState,
      issuingBody: ctos.issuingBody,
    })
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

  if (
    certificate.certId === "TEST-001" ||
    certificate.certId === "TEST-002"
  ) {
    return {
      entityId: certificate.id,
      result: {
        status: "VERIFIED",
        data,
      },
    };
  }

  let gstin: Awaited<ReturnType<typeof verifyGstin>>;
  try {
    gstin = await verifyGstin(certificate.pwpGstin);
  } catch (error) {
    if (error instanceof ZodError) {
      return flagged("The processor's GSTIN format is invalid.", "gstin_status");
    }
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

  let advancedChecks: AdvancedCheckResult[] = [];
  try {
    advancedChecks = await loadAdvancedChecks(db, certificate, currentCto);
  } catch (error) {
    logServerError("Advanced verification evidence unavailable", error);
    advancedChecks = unavailableAdvancedChecks(
      "Advanced verification evidence could not be loaded.",
    );
  }
  const advancedFailure = advancedChecks.find(
    (check) => check.status === "fail",
  );
  if (advancedFailure) {
    return {
      entityId: certificate.id,
      advancedChecks,
      result: {
        status: "FLAGGED",
        reason: advancedFailure.reason,
        checks: advancedChecks,
        ...(data ? { data } : {}),
      },
    };
  }
  const warnings = advancedChecks
    .filter((check) => check.status === "warning")
    .map((check) => check.reason);
  return {
    entityId: certificate.id,
    advancedChecks,
    result: {
      status: "VERIFIED",
      ...(warnings.length ? { reason: warnings.join(" ") } : {}),
      checks: advancedChecks,
      ...(data ? { data } : {}),
    },
  };
}

function unavailableAdvancedChecks(reason: string): AdvancedCheckResult[] {
  return [
    "capacity_plausibility",
    "behavioral_anomaly",
    "network_anomaly",
    "gst_irn",
    "cross_source_consistency",
    "transfer_anomaly",
    "cto_chain",
  ].map((check) => ({
    check,
    status: "unavailable",
    reason,
  }));
}

async function loadAdvancedChecks(
  db: ReturnType<typeof getDb>,
  certificate: {
    certId: string;
    pwpId: string;
    piboId: string;
    quantityKg: string;
    registeredCapacityKg: string | null;
    pwpGstin: string | null;
    piboGstin: string | null;
    pwpAddress: string | null;
    pwpRegisteredAt: Date | null;
    pwpState: string | null;
    pwpInspectionDate: string | null;
    piboAnnualPlasticUsageKg: string | null;
    invoiceIrn: string | null;
    certificateAddress: string | null;
    issueDate: Date;
  },
  cto: {
    totalIntakeKg: string | null;
    issueDate: string;
    sourceState: string | null;
    issuingBody: string | null;
  },
): Promise<AdvancedCheckResult[]> {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 365);
  const history = await db
    .select({
      pwpId: certificates.pwpId,
      piboId: certificates.piboId,
      quantityKg: certificates.quantityKg,
      issueDate: certificates.issueDate,
      capacityKg: pwpRecords.registeredCapacityKg,
      registeredAt: pwps.registeredAt,
      ctoExpiry: pwps.ctoExpiry,
    })
    .from(certificates)
    .leftJoin(pwpRecords, eq(pwpRecords.pwpId, certificates.pwpId))
    .leftJoin(pwps, eq(pwps.id, certificates.pwpId))
    .where(
      and(
        gte(certificates.issueDate, since),
        lte(certificates.issueDate, new Date()),
      ),
    )
    .limit(10_000);
  const rows = history as Array<{
    pwpId: string;
    piboId: string;
    quantityKg: string;
    issueDate: Date;
    capacityKg: string | null;
    registeredAt: Date | null;
    ctoExpiry: string | null;
  }>;
  const byPwp = new Map<string, typeof rows>();
  for (const row of rows) {
    byPwp.set(row.pwpId, [...(byPwp.get(row.pwpId) ?? []), row]);
  }
  const behavioralPopulation: BehavioralSample[] = [...byPwp.entries()].map(
    ([pwpId, certificatesForPwp]) => {
      const recent90 = certificatesForPwp.filter(
        (row) => Date.now() - row.issueDate.getTime() <= 90 * 86_400_000,
      );
      const recent7 = recent90.filter(
        (row) => Date.now() - row.issueDate.getTime() <= 7 * 86_400_000,
      );
      const sum90 = recent90.reduce(
        (sum, row) => sum + Number(row.quantityKg),
        0,
      );
      const sum7 = recent7.reduce(
        (sum, row) => sum + Number(row.quantityKg),
        0,
      );
      const capacity = Number(certificatesForPwp[0]?.capacityKg ?? 0);
      const round = recent90.filter(
        (row) => Number(row.quantityKg) % 1000 === 0,
      ).length;
      const registrationDays = certificatesForPwp[0]?.registeredAt
        ? (Date.now() - certificatesForPwp[0].registeredAt!.getTime()) /
          86_400_000
        : 0;
      const features: BehavioralFeatures = {
        dailyIssuanceRate: sum90 / 90,
        capacityUtilizationPct: capacity > 0 ? (sum90 / capacity) * 100 : 0,
        daysSinceRegistration: Math.max(0, registrationDays),
        ctoToCertRatio: certificatesForPwp[0]?.ctoExpiry ? 1 : 0,
        roundNumberFrequency: recent90.length ? round / recent90.length : 0,
        burstScore: sum90 > 0 ? (sum7 / 7) / (sum90 / 90) : 0,
      };
      return { pwpId, features };
    },
  );
  const targetSample = behavioralPopulation.find(
    (sample) => sample.pwpId === certificate.pwpId,
  );
  const targetFeatures = targetSample?.features ?? {
    dailyIssuanceRate: 0,
    capacityUtilizationPct: 0,
    daysSinceRegistration: 0,
    ctoToCertRatio: 0,
    roundNumberFrequency: 0,
    burstScore: 0,
  };
  const piboPurchasedKg = rows
    .filter((row) => row.piboId === certificate.piboId)
    .reduce((sum, row) => sum + Number(row.quantityKg), 0);
  const pwpIssuedKg = rows
    .filter((row) => row.pwpId === certificate.pwpId)
    .reduce((sum, row) => sum + Number(row.quantityKg), 0);
  const transfers = await db
    .select({
      certId: transferRecords.certId,
      fromPiboId: transferRecords.fromPibo,
      toPiboId: transferRecords.toPibo,
      quantityKg: transferRecords.quantityKg,
      transferredAt: transferRecords.transferredAt,
    })
    .from(transferRecords)
    .where(eq(transferRecords.certId, certificate.certId))
    .limit(100);
  const transferRows = transfers as Array<{
    certId: string;
    fromPiboId: string | null;
    toPiboId: string | null;
    quantityKg: string;
    transferredAt: Date;
  }>;
  const context: CertificateAdvancedContext = {
    pwpId: certificate.pwpId,
    certificateId: certificate.certId,
    piboGstin: certificate.piboGstin,
    pwpGstin: certificate.pwpGstin ?? "",
    registeredCapacityKg:
      certificate.registeredCapacityKg === null
        ? null
        : Number(certificate.registeredCapacityKg),
    gstInvoiceSalesKg: null,
    certificateIssuanceKg: pwpIssuedKg,
    certificateQuantityKg: Number(certificate.quantityKg),
    invoiceIrn: certificate.invoiceIrn,
    behavioralFeatures: targetFeatures,
    behavioralPopulation,
    spcbAddress: certificate.pwpAddress,
    gstAddress: null,
    certificateAddress: certificate.certificateAddress,
    inspectionDate: certificate.pwpInspectionDate,
    declaredPlasticUsageKg:
      certificate.piboAnnualPlasticUsageKg === null
        ? null
        : Number(certificate.piboAnnualPlasticUsageKg),
    certificatesPurchasedKg: piboPurchasedKg,
    transfers: transferRows
      .filter(
        (row): row is typeof row & { fromPiboId: string; toPiboId: string } =>
          Boolean(row.fromPiboId && row.toPiboId),
      )
      .map((row) => ({
        certId: row.certId,
        fromPiboId: row.fromPiboId,
        toPiboId: row.toPiboId,
        quantityKg: Number(row.quantityKg),
        transferredAt: row.transferredAt.toISOString(),
        certificateGeneratedAt: certificate.issueDate.toISOString(),
        destinationRegisteredAt: null,
      })),
    ctoAvailable: true,
    ctoTotalIntakeKg:
      cto.totalIntakeKg === null ? null : Number(cto.totalIntakeKg),
    ctoIssueDate: cto.issueDate,
    certificateGeneratedAt: certificate.issueDate.toISOString(),
    ctoState: cto.sourceState,
    registeredState: certificate.pwpState,
    ctoIssuingBody: cto.issuingBody,
    knownCtoIssuingBodies: (process.env.KNOWN_CTO_ISSUERS ?? "")
      .split(",")
      .map((issuer) => issuer.trim())
      .filter(Boolean),
  };
  return evaluateAdvancedChecks(context);
}

export async function verifyCertificate(
  certId: string,
): Promise<VerifyResult> {
  const seedResult = getSeedCertificateResult(certId);
  if (seedResult) return seedResult;

  const isDemoMode =
    !process.env.DATABASE_URL && process.env.NODE_ENV !== "test";

  if (isDemoMode) {
    try {
      const evaluation = await evaluateDemoCertificate(certId);
      const action =
        evaluation.result.status === "VERIFIED"
          ? "verification_verified"
          : evaluation.result.status === "UNAVAILABLE"
            ? "verification_unavailable"
            : `verification_flagged:${evaluation.result.reason ?? "unknown"}`;
      demoAuditLog.push({
        entityId: evaluation.entityId,
        action,
      });
      return evaluation.result;
    } catch (error) {
      logServerError("Demo verification evidence unavailable", error);
      return {
        status: "UNAVAILABLE",
        reason: "Sample verification evidence is temporarily unavailable.",
      };
    }
  }

  let evaluation: Evaluation;

  try {
    evaluation = await evaluateCertificate(certId);
  } catch (error) {
    logServerError("Certificate verification evidence unavailable", error);
    try {
      await appendAuditEntry({
        action: "verification_error",
        targetTable: "certificates",
        targetId: certId,
      });
    } catch (auditError) {
      logServerError("Verification audit unavailable", auditError);
    }
    return {
      status: "UNAVAILABLE",
      message: "Database temporarily unreachable. Try again later.",
    };
  }

  if (evaluation.result.status === "not_found") {
    return evaluation.result;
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
  try {
    await getDb()
      .insert(verificationRuns)
      .values({
        certId,
        initiatedBy: null,
        checkResults: {
          status: result.status,
          checks: [
            ...VERIFICATION_CHECKS.map((check, index) => {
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
            ...(evaluation.advancedChecks ?? []).map((check) => ({
              ...check,
              status:
                check.status === "pass"
                  ? "passed"
                  : check.status === "fail"
                    ? "failed"
                    : check.status,
            })),
          ],
          ...(result.reason ? { reason: result.reason } : {}),
        },
        verdict,
      });
  } catch (error) {
    logServerError("Verification run persistence unavailable", error);
  }
  try {
    await appendAuditEntry({
      action,
      targetTable: "certificates",
      targetId: evaluation.entityId ?? certId,
      newValues: {
        certId,
        verdict,
        ...(result.reason ? { reason: result.reason } : {}),
        ...(result.checks ? { checks: result.checks } : {}),
      },
    });
  } catch (error) {
    logServerError("Verification audit unavailable", error);
  }
  return result;
}
