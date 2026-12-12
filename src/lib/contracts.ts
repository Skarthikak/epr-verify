import { z } from "zod";

const dataSchema = z.object({
  piboName: z.string(),
  recycledContent: z.string(),
});

export const verificationResultSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("VERIFIED"),
    data: dataSchema,
  }),
  z.object({
    status: z.literal("FLAGGED"),
    reason: z.string(),
    data: dataSchema.optional(),
  }),
  z.object({
    status: z.literal("UNAVAILABLE"),
    reason: z.string(),
    data: dataSchema.optional(),
  }),
]);

export type VerificationResult = z.infer<typeof verificationResultSchema>;
