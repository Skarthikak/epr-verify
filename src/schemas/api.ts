import { z } from "zod";
import { certificateIdSchema } from "@/lib/verify/certificate-id";

function sanitizedString(maxLength: number) {
  return z
    .string()
    .max(maxLength * 4)
    .transform((value) =>
      value.replace(/<[^>]*>/g, "").replace(/[\u0000-\u001f\u007f]/g, "").trim(),
    )
    .pipe(z.string().min(1).max(maxLength));
}

export const verifyRequestSchema = z
  .object({
    certId: certificateIdSchema,
    refresh: z.boolean().optional(),
  })
  .strict();

export const signInRequestSchema = z
  .object({
    email: sanitizedString(254).pipe(z.email()),
    password: z.string().min(1).max(128),
  })
  .strict();

export const signOutRequestSchema = z.object({}).strict();
