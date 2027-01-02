import { and, eq, gte, lte, sql } from "drizzle-orm";
import { getDb, hasDatabaseConnectionConfigured } from "@/lib/db";
import { verifyGstin } from "@/lib/adapters/real";
import { findMockCertificate } from "@/lib/adapters/mock";
import { appendAuditEntry } from "@/lib/security/audit-logger";
import { logServerError } from "@/lib/security/request";
import { normalizeCertificateId } from "@/lib/verify/certificate-id";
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
import { z, ZodError } from "zod";
import { isIndianStateCode } from "@/lib/data/real-pwp-fact-check";

export type VerifyResult = {
  status:
    | "VERIFIED"
    | "FLAGGED"
    | "EXPIRED"
    | "REVOKED"
    | "UNAVAILABLE"
    | "NOT_FOUND"
    | "SOURCE_VERIFIED";
  reasonCode?: string;
  reason?: string;
  message?: string;
  hint?: string;
  notes?: string[];
  pendingFields?: string[];
  stale?: boolean;
  data?: object;
  checks?: AdvancedCheckResult[];
  verificationRunId?: string;
  verifiedAt?: string;
};

type Evaluation = {
  entityId: string | null;
  result: VerifyResult;
  failedCheck?: VerificationCheck;
  advancedChecks?: AdvancedCheckResult[];
};

export class InvalidCertificateIdError extends Error {
  constructor() {
    super("Invalid certificate ID.");
    this.name = "InvalidCertificateIdError";
  }
}

class InvalidDatabaseRecordError extends Error {
  constructor() {
    super("A verification database record failed validation.");
    this.name = "InvalidDatabaseRecordError";
  }
}

const numericDatabaseValueSchema = z.union([
  z.string().regex(/^-?\d+(?:\.\d+)?$/),
  z.number().finite(),
]);
const nullableNumericDatabaseValueSchema = numericDatabaseValueSchema.nullable();

const realPwpRecordSchema = z.object({
  id: z.string().uuid(),
  unitName: z.string().min(1).max(256),
  address: z.string().max(512).nullable(),
  stateCode: z.string().min(1).max(32),
  registrationType: z.string().max(128).nullable(),
  ctoName: z.string().max(256).nullable(),
  ctoExpiry: z.string().max(32).nullable(),
  gstin: z.string().max(32).nullable(),
  registeredCapacityMt: nullableNumericDatabaseValueSchema,
  issuedLast12MonthsMt: nullableNumericDatabaseValueSchema,
  validFrom: z.string().max(32).nullable(),
  validUntil: z.string().max(32).nullable(),
  eprCategory: z.string().max(128).nullable(),
  lastEnrichedAt: z.date().nullable(),
  sourceUrl: z.string().url().max(2048),
  sourceName: z.enum(["CPCB_PWP_PDF", "MPCB_DASHBOARD"]),
  fetchedAt: z.date(),
  factCheckStatus: z.enum([
    "pending",
    "verified",
    "discrepancy",
    "unverifiable",
  ]),
  factCheckNotes: z.string().max(4096).nullable(),
});

const certificateRecordSchema = z.object({
  id: z.string().uuid(),
  certId: z.string().min(1).max(128),
  certificateStatus: z.enum(["active", "expired", "revoked"]),
  pwpId: z.string().uuid(),
  piboId: z.string().uuid(),
  quantityKg: numericDatabaseValueSchema,
  recycledContent: numericDatabaseValueSchema,
  pwpName: z.string().max(256).nullable(),
  pwpGstin: z.string().max(32).nullable(),
  pwpStatus: z.string().max(32).nullable(),
  registeredCapacityKg: nullableNumericDatabaseValueSchema,
  pwpRecordId: z.string().uuid().nullable(),
  pwpAddress: z.string().max(512).nullable(),
  pwpRegisteredAt: z.date().nullable(),
  pwpState: z.string().max(64).nullable(),
  pwpInspectionDate: z.string().max(32).nullable(),
  piboName: z.string().max(256).nullable(),
  piboGstin: z.string().max(32).nullable(),
  piboAnnualPlasticUsageKg: nullableNumericDatabaseValueSchema,
  invoiceIrn: z.string().max(256).nullable(),
  certificateAddress: z.string().max(512).nullable(),
  issueDate: z.date(),
  expiryDate: z.date(),
});

const ctoRecordSchema = z.object({
  id: z.string().uuid(),
  totalIntakeKg: nullableNumericDatabaseValueSchema,
  issueDate: z.string().max(32),
  sourceState: z.string().max(64).nullable(),
  issuingBody: z.string().max(256).nullable(),
});

const historyRecordSchema = z.object({
  pwpId: z.string().uuid(),
  piboId: z.string().uuid(),
  quantityKg: numericDatabaseValueSchema,
  issueDate: z.date(),
  capacityKg: nullableNumericDatabaseValueSchema,
  registeredAt: z.date().nullable(),
  ctoExpiry: z.string().max(32).nullable(),
});

const transferRecordSchema = z.object({
  certId: z.string().min(1).max(128),
  fromPiboId: z.string().uuid().nullable(),
  toPiboId: z.string().uuid().nullable(),
  quantityKg: numericDatabaseValueSchema,
  transferredAt: z.date(),
});

function parseDatabaseRecord<T extends z.ZodType>(
  schema: T,
  value: unknown,
): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new InvalidDatabaseRecordError();
  }
  return parsed.data;
}

const demoAuditLog: Array<{ entityId: string | null; action: string }> = [];

function isLocalMockMode() {
  return (
    process.env.DATA_MODE === "mock" &&
    process.env.NODE_ENV !== "test" &&
    process.env.NODE_ENV !== "production"
  );
}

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
      reasonCode: "GSTIN_EVIDENCE_UNAVAILABLE",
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
        status: "NOT_FOUND",
        reasonCode: "CERTIFICATE_NOT_FOUND",
        message: `Certificate '${certId}' was not found in our records.`,
        hint:
          "Verify the ID is correct. If it's a real certificate, it may not be in our database yet.",
        checks: [],
      },
    };
  }

  if (certId === "TEST-003") {
    return {
      entityId: certificate.certId,
      result: {
        status: "UNAVAILABLE",
        reasonCode: "GSTIN_EVIDENCE_UNAVAILABLE",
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
  refreshRequested = false,
): Promise<Evaluation> {
  const db = await getDb();
  if (z.string().uuid().safeParse(certId).success) {
    const [sourceRecordRow] = await db
      .select({
        id: realPwpRecords.id,
        unitName: realPwpRecords.unitName,
        address: realPwpRecords.address,
        stateCode: realPwpRecords.stateCode,
        registrationType: realPwpRecords.registrationType,
        ctoName: realPwpRecords.ctoName,
        ctoExpiry: realPwpRecords.ctoExpiry,
        gstin: realPwpRecords.gstin,
        registeredCapacityMt: realPwpRecords.registeredCapacityMt,
        issuedLast12MonthsMt: realPwpRecords.issuedLast12MonthsMt,
        validFrom: realPwpRecords.validFrom,
        validUntil: realPwpRecords.validUntil,
        eprCategory: realPwpRecords.eprCategory,
        lastEnrichedAt: realPwpRecords.lastEnrichedAt,
        sourceUrl: realPwpRecords.sourceUrl,
        sourceName: realPwpRecords.sourceName,
        fetchedAt: realPwpRecords.fetchedAt,
        factCheckStatus: realPwpRecords.factCheckStatus,
        factCheckNotes: realPwpRecords.factCheckNotes,
      })
      .from(realPwpRecords)
      .where(eq(realPwpRecords.id, certId))
      .limit(1);
    const sourceRecord = sourceRecordRow
      ? parseDatabaseRecord(realPwpRecordSchema, sourceRecordRow)
      : undefined;
    if (sourceRecord) {
      const stateValid = isIndianStateCode(sourceRecord.stateCode);
      const hasDiscrepancy = sourceRecord.factCheckStatus === "discrepancy";
      const enrichmentFields = [
        { name: "cto_name", label: "CTO name", value: sourceRecord.ctoName },
        { name: "cto_expiry", label: "CTO expiry", value: sourceRecord.ctoExpiry },
        { name: "gstin", label: "GSTIN", value: sourceRecord.gstin },
        {
          name: "registered_capacity_mt",
          label: "registered capacity",
          value: sourceRecord.registeredCapacityMt,
        },
        {
          name: "issued_last_12_months_mt",
          label: "last-12-month issuance",
          value: sourceRecord.issuedLast12MonthsMt,
        },
        { name: "valid_from", label: "validity start", value: sourceRecord.validFrom },
        { name: "valid_until", label: "validity end", value: sourceRecord.validUntil },
        { name: "epr_category", label: "EPR category", value: sourceRecord.eprCategory },
      ];
      const pendingFields = enrichmentFields
        .filter(({ value }) => value === null || value === "")
        .map(({ name }) => name);
      const lastEnrichedAt = sourceRecord.lastEnrichedAt;
      const stale =
        !lastEnrichedAt ||
        Date.now() - lastEnrichedAt.getTime() > 30 * 24 * 60 * 60 * 1000;
      const refreshNote = refreshRequested
        ? process.env.SCRAPER_ENABLED === "true"
          ? "Live verification is not configured; data is updated through authorized imports only."
          : `Live verification unavailable. Data last enriched: ${lastEnrichedAt?.toISOString() ?? "never"}.`
        : null;
      const notes = [
        ...enrichmentFields
          .filter(({ value }) => value === null || value === "")
          .map(({ label }) => `${label} pending enrichment.`),
        ...(refreshNote ? [refreshNote] : []),
      ];
      const checks: AdvancedCheckResult[] = [
        {
          check: "source_record",
          name: "Source Record",
          status: "pass",
          reason: "Unit found in real_pwp_records",
          detail: "Unit found in real_pwp_records",
          evidence: `${sourceRecord.sourceName} ${sourceRecord.fetchedAt.toISOString()}`,
        },
        {
          check: "state_match",
          name: "State Match",
          status: "pass",
          reason: `State code: ${sourceRecord.stateCode}`,
          detail: `State code: ${sourceRecord.stateCode}`,
        },
        {
          check: "fact_check_status",
          name: "Fact Check Status",
          status: sourceRecord.factCheckStatus === "verified" ? "pass" : "flag",
          reason:
            sourceRecord.factCheckStatus === "verified"
              ? "The imported source record passed its fact-check."
              : "The imported source record needs review.",
          detail:
            sourceRecord.factCheckStatus === "verified"
              ? "The imported source record passed its fact-check."
              : "The imported source record needs review.",
        },
        {
          check: "cto_details",
          name: "CTO Details",
          status: sourceRecord.ctoName || sourceRecord.ctoExpiry ? "pass" : "pending",
          reason:
            sourceRecord.ctoName || sourceRecord.ctoExpiry
              ? "Imported CTO details are present."
              : "Not yet enriched",
          detail:
            sourceRecord.ctoName || sourceRecord.ctoExpiry
              ? "Imported CTO details are present."
              : "Not yet enriched",
        },
        {
          check: "gstin",
          name: "GSTIN",
          status: sourceRecord.gstin ? "pass" : "pending",
          reason: sourceRecord.gstin ? "GSTIN is present." : "Not yet enriched",
          detail: sourceRecord.gstin ? "GSTIN is present." : "Not yet enriched",
        },
        {
          check: "registered_capacity",
          name: "Registered Capacity",
          status: sourceRecord.registeredCapacityMt ? "pass" : "pending",
          reason: sourceRecord.registeredCapacityMt
            ? "Registered capacity is present."
            : "Not yet enriched",
          detail: sourceRecord.registeredCapacityMt
            ? "Registered capacity is present."
            : "Not yet enriched",
        },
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
          status: "warning",
          reason:
            sourceRecord.ctoName && sourceRecord.ctoExpiry
              ? "Imported CTO details are present but not independently verified."
              : "CTO details are pending enrichment.",
        },
        {
          check: "gstin_status",
          status: "warning",
          reason: sourceRecord.gstin
            ? "Imported GSTIN is present but not independently verified."
            : "GSTIN is pending enrichment.",
        },
        {
          check: "annual_capacity",
          status: "warning",
          reason: sourceRecord.registeredCapacityMt
            ? "Imported capacity is present but not independently verified."
            : "Capacity is pending enrichment.",
        },
        {
          check: "duplicate_certificate",
          status: "pass",
          reason: "The source-backed PWP record has a unique registry ID.",
        },
        ...unavailableAdvancedChecks(
          "Advanced certificate-level evidence is not present in the PWP directory.",
        ),
      ];
      return {
        entityId: sourceRecord.id,
        advancedChecks: checks,
        result: {
          status: "SOURCE_VERIFIED",
          reason: !stateValid
            ? `State/UT code ${sourceRecord.stateCode} is not recognized.`
            : hasDiscrepancy
              ? "The imported public record has a fact-check discrepancy."
              : "A public processor registry row was found; this is not certificate verification.",
          checks,
          notes,
          pendingFields,
          stale: stale || refreshRequested,
          data: {
            unitName: sourceRecord.unitName,
            address: sourceRecord.address,
            stateCode: sourceRecord.stateCode,
            registrationType: sourceRecord.registrationType,
            ctoName: sourceRecord.ctoName,
            ctoExpiry: sourceRecord.ctoExpiry,
            gstin: sourceRecord.gstin,
            registeredCapacityMt: sourceRecord.registeredCapacityMt,
            issuedLast12MonthsMt: sourceRecord.issuedLast12MonthsMt,
            validFrom: sourceRecord.validFrom,
            validUntil: sourceRecord.validUntil,
            eprCategory: sourceRecord.eprCategory,
            lastEnrichedAt: lastEnrichedAt?.toISOString() ?? null,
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
  const [certificateRow] = await db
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
      expiryDate: certificates.expiryDate,
    })
    .from(certificates)
    .leftJoin(pwps, eq(certificates.pwpId, pwps.id))
    .leftJoin(pwpRecords, eq(pwpRecords.pwpId, pwps.id))
    .leftJoin(pibos, eq(certificates.piboId, pibos.id))
    .where(sql`lower(${certificates.certId}) = ${certId.toLowerCase()}`)
    .limit(1);

  const certificate = certificateRow
    ? parseDatabaseRecord(certificateRecordSchema, certificateRow)
    : undefined;

  if (!certificate) {
    return {
      entityId: null,
      result: {
        status: "NOT_FOUND",
        reasonCode: "CERTIFICATE_NOT_FOUND",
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
          certId: certificate.certId,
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

  if (certificate.certificateStatus === "revoked") {
    return {
      entityId: certificate.id,
      result: {
        status: "REVOKED",
        reasonCode: "CERTIFICATE_REVOKED",
        reason: "This certificate is recorded as revoked.",
        ...(data ? { data } : {}),
      },
    };
  }

  if (
    certificate.certificateStatus === "expired" ||
    certificate.expiryDate.getTime() < Date.now()
  ) {
    return {
      entityId: certificate.id,
      result: {
        status: "EXPIRED",
        reasonCode: "CERTIFICATE_EXPIRED",
        reason: "This certificate is recorded as expired.",
        ...(data ? { data } : {}),
      },
    };
  }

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

  if (
    isLocalMockMode() &&
    certificate.certId.toUpperCase() === "TEST-003"
  ) {
    return {
      entityId: certificate.id,
      failedCheck: "gstin_status",
      result: {
        status: "UNAVAILABLE",
        reasonCode: "GSTIN_EVIDENCE_UNAVAILABLE",
        reason: "Required GST/IRN evidence is unavailable.",
        ...(data ? { data } : {}),
      },
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const [currentCtoRow] = await db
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
  const currentCto = currentCtoRow
    ? parseDatabaseRecord(ctoRecordSchema, currentCtoRow)
    : undefined;

  if (!currentCto) {
    return flagged("The processor's CTO is expired or inactive.", "spcb_consent");
  }

  if (
    isLocalMockMode() &&
    (certificate.certId === "TEST-001" ||
      certificate.certId === "TEST-002")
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
        reasonCode: "GSTIN_PROVIDER_UNAVAILABLE",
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
  const [capacityCheckRow] = await db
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
  const [capacityCheck] = parseDatabaseRecord(
    z.array(z.object({ exceedsCapacity: z.boolean() })),
    capacityCheckRow ? [capacityCheckRow] : [],
  );
  if (!capacityCheck) {
    throw new InvalidDatabaseRecordError();
  }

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
  db: Awaited<ReturnType<typeof getDb>>,
  certificate: {
    certId: string;
    pwpId: string;
    piboId: string;
    quantityKg: string | number;
    registeredCapacityKg: string | number | null;
    pwpGstin: string | null;
    piboGstin: string | null;
    pwpAddress: string | null;
    pwpRegisteredAt: Date | null;
    pwpState: string | null;
    pwpInspectionDate: string | null;
    piboAnnualPlasticUsageKg: string | number | null;
    invoiceIrn: string | null;
    certificateAddress: string | null;
    issueDate: Date;
  },
  cto: {
    totalIntakeKg: string | number | null;
    issueDate: string;
    sourceState: string | null;
    issuingBody: string | null;
  },
): Promise<AdvancedCheckResult[]> {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 365);
  const historyRows = await db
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
  const rows = parseDatabaseRecord(z.array(historyRecordSchema), historyRows);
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
  const transferRowsRaw = await db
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
  const parsedTransferRows = parseDatabaseRecord(
    z.array(transferRecordSchema),
    transferRowsRaw,
  );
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
    transfers: parsedTransferRows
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
  options: { refreshRequested?: boolean } = {},
): Promise<VerifyResult> {
  const normalizedCertId = normalizeCertificateId(certId);
  if (!normalizedCertId) {
    throw new InvalidCertificateIdError();
  }

  const isDemoModeEnabled = isLocalMockMode();

  if (isDemoModeEnabled) {
    const seedResult = getSeedCertificateResult(normalizedCertId);
    if (seedResult) return seedResult;
  }

  const isDemoMode =
    isDemoModeEnabled && !(await hasDatabaseConnectionConfigured());

  if (isDemoMode) {
    try {
      const evaluation = await evaluateDemoCertificate(normalizedCertId);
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
        reasonCode: "DEMO_DATA_UNAVAILABLE",
        reason: "Sample verification evidence is temporarily unavailable.",
      };
    }
  }

  let evaluation: Evaluation;

  try {
    evaluation = await evaluateCertificate(
      normalizedCertId,
      options.refreshRequested ?? false,
    );
  } catch (error) {
    logServerError("Certificate verification evidence unavailable", error);
    try {
      await appendAuditEntry({
        action: "verification_error",
        targetTable: "certificates",
        targetId: normalizedCertId,
      });
    } catch (auditError) {
      logServerError("Verification audit unavailable", auditError);
    }
    return {
      status: "UNAVAILABLE",
      reasonCode:
        error instanceof InvalidDatabaseRecordError
          ? "INVALID_DATABASE_RECORD"
          : (await hasDatabaseConnectionConfigured())
            ? "DATABASE_UNAVAILABLE"
            : "DATABASE_NOT_CONFIGURED",
      message:
        error instanceof InvalidDatabaseRecordError
          ? "Verification data failed validation and requires review."
          : "The verification service is temporarily unavailable.",
    };
  }

  if (evaluation.result.status === "NOT_FOUND") {
    return evaluation.result;
  }

  const { result } = evaluation;
  let action = `verification_flagged:${result.reason ?? "unknown"}`;
  let verdict: "verified" | "flagged" | "unavailable" = "flagged";
  if (result.status === "SOURCE_VERIFIED") {
    action = "verification_source_verified";
    verdict = "verified";
  } else if (result.status === "VERIFIED") {
    action = "verification_verified";
    verdict = "verified";
  } else if (result.status === "UNAVAILABLE") {
    action = "verification_unavailable";
    verdict = "unavailable";
  } else if (result.status === "EXPIRED" || result.status === "REVOKED") {
    action = `verification_${result.status.toLowerCase()}`;
  }
  try {
    const [persistedRun] = await (await getDb())
      .insert(verificationRuns)
      .values({
        certId: normalizedCertId,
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
                  : check.status === "fail" || check.status === "flag"
                    ? "failed"
                    : check.status,
            })),
          ],
          ...(result.reason ? { reason: result.reason } : {}),
        },
        verdict,
      })
      .returning({
        id: verificationRuns.id,
        timestamp: verificationRuns.timestamp,
      });
    if (persistedRun) {
      result.verificationRunId = persistedRun.id;
      result.verifiedAt = persistedRun.timestamp.toISOString();
    }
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
        ...(result.notes ? { notes: result.notes } : {}),
        ...(result.pendingFields
          ? { pendingFields: result.pendingFields }
          : {}),
        ...(result.stale !== undefined ? { stale: result.stale } : {}),
        ...(result.checks ? { checks: result.checks } : {}),
      },
    });
  } catch (error) {
    logServerError("Verification audit unavailable", error);
  }
  return result;
}
