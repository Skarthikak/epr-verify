import { z } from "zod";

export const verificationStatusSchema = z.enum([
  "VERIFIED",
  "FLAGGED",
  "EXPIRED",
  "REVOKED",
  "NOT_FOUND",
  "UNAVAILABLE",
  "SOURCE_VERIFIED",
]);

export const publicVerificationDataSchema = z
  .object({
    piboName: z.string().max(256).optional(),
    pwpName: z.string().max(256).optional(),
    unitName: z.string().max(256).optional(),
    address: z.string().max(512).nullable().optional(),
    state: z.string().max(64).optional(),
    stateCode: z.string().max(32).optional(),
    city: z.string().max(128).optional(),
    category: z.string().max(128).optional(),
    registrationType: z.string().max(128).nullable().optional(),
    registrationRef: z.string().max(256).optional(),
    gstStatus: z.string().max(32).optional(),
    maskedGstin: z.string().max(15).optional(),
    ctoStatus: z.string().max(32).optional(),
    ctoExpiry: z.string().max(32).nullable().optional(),
    registeredCapacityMT: z.union([z.string().max(32), z.number()]).optional(),
    issuedLast12MonthsMT: z.union([z.string().max(32), z.number()]).optional(),
    claimedBatchMT: z.union([z.string().max(32), z.number()]).optional(),
    monthlyPowerKwh: z.number().finite().optional(),
    recycledContentPct: z.number().finite().optional(),
    recycledContent: z.union([z.string().max(32), z.number()]).optional(),
    dataSource: z.string().max(256).optional(),
    lastVerified: z.string().max(64).optional(),
    registeredCapacityMt: z.union([z.string().max(32), z.number()]).nullable().optional(),
    issuedLast12MonthsMt: z.union([z.string().max(32), z.number()]).nullable().optional(),
    validFrom: z.string().max(32).nullable().optional(),
    validUntil: z.string().max(32).nullable().optional(),
    eprCategory: z.string().max(128).nullable().optional(),
    lastEnrichedAt: z.string().max(64).nullable().optional(),
    sourceUrl: z.string().max(2048).url().optional(),
    sourceName: z.string().max(64).optional(),
    fetchedAt: z.string().max(64).optional(),
  })
  .partial()
  .strip();

const verificationCheckSchema = z
  .object({
    check: z.string().min(1).max(64),
    name: z.string().max(128).optional(),
    status: z.enum(["pass", "fail", "flag", "pending", "warning", "unavailable"]),
    reason: z.string().max(512),
  })
  .strict();

const resultFields = {
  reasonCode: z.string().regex(/^[A-Z0-9_]{2,64}$/).optional(),
  verificationRunId: z.string().uuid().optional(),
  verifiedAt: z.string().datetime().optional(),
  reason: z.string().max(512).optional(),
  message: z.string().max(512).optional(),
  hint: z.string().max(512).optional(),
  notes: z.array(z.string().max(256)).max(32).optional(),
  pendingFields: z.array(z.string().max(64)).max(32).optional(),
  stale: z.boolean().optional(),
  data: publicVerificationDataSchema.optional(),
  checks: z.array(verificationCheckSchema).max(64).optional(),
};

export const verificationResponseSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("VERIFIED"), ...resultFields }).strip(),
  z.object({ status: z.literal("FLAGGED"), ...resultFields }).strip(),
  z.object({ status: z.literal("EXPIRED"), ...resultFields }).strip(),
  z.object({ status: z.literal("REVOKED"), ...resultFields }).strip(),
  z.object({
    status: z.literal("NOT_FOUND"),
    ...resultFields,
    reasonCode: z.literal("CERTIFICATE_NOT_FOUND"),
  }).strip(),
  z.object({
    status: z.literal("UNAVAILABLE"),
    ...resultFields,
    reasonCode: z.string().regex(/^[A-Z0-9_]{2,64}$/),
  }).strip(),
  z.object({ status: z.literal("SOURCE_VERIFIED"), ...resultFields }).strip(),
]);

export type VerificationStatus = z.infer<typeof verificationStatusSchema>;
export type VerificationResponse = z.infer<typeof verificationResponseSchema>;
