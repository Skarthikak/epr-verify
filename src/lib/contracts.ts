import { z } from "zod";

const dataSchema = z.object({
  piboName: z.string(),
  recycledContent: z.string(),
});

const reasonCodeSchema = z.enum([
  "CERTIFICATE_NOT_FOUND",
  "DUPLICATE_EXTERNAL_ID",
  "PROCESSOR_INACTIVE",
  "CTO_NOT_CURRENT",
  "GSTIN_INACTIVE",
  "CAPACITY_EXCEEDED",
  "PIBO_RECORD_INCOMPLETE",
]);

export const verificationResultSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("VERIFIED"),
    data: dataSchema,
  }),
  z.object({
    status: z.literal("FLAGGED"),
    reason: z.object({
      code: reasonCodeSchema,
      message: z.string(),
    }),
    data: dataSchema.optional(),
  }),
]);

export type VerificationResult = z.infer<typeof verificationResultSchema>;
