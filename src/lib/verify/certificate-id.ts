import { z } from "zod";

export const normalizedCertificateIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Z0-9](?:[A-Z0-9._/-]{0,126}[A-Z0-9])?$/);

export const certificateIdSchema = z
  .string()
  .max(512)
  .transform((value, context) => {
    let decoded: string;
    try {
      decoded = decodeURIComponent(value);
    } catch {
      context.addIssue({
        code: "custom",
        message: "Invalid certificate ID encoding.",
      });
      return z.NEVER;
    }

    return decoded.normalize("NFKC").trim().toUpperCase();
  })
  .pipe(normalizedCertificateIdSchema);

export function normalizeCertificateId(value: unknown): string | null {
  const parsed = certificateIdSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
