import { z } from "zod";
import { GstnVerificationError } from "@/lib/gstn-errors";
import type { GstnResult } from "@/lib/gstn";

export const gstinInputSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
    "Enter a valid 15-character GSTIN.",
  );

const gstinDataSchema = z
  .object({
    gstin: z.string().length(15),
    legal_name: z.string().trim().min(1),
    status: z.string().trim().min(1),
    trade_name: z.string().nullable().optional(),
    taxpayer_type: z.string().nullable().optional(),
    business_constitution: z.string().nullable().optional(),
    registration_date: z.string().nullable().optional(),
    cancellation_date: z.string().nullable().optional(),
    state_code: z.string().nullable().optional(),
    state_jurisdiction: z.string().nullable().optional(),
    address: z.string().nullable().optional(),
    pincode: z.string().nullable().optional(),
    nature_of_business: z.array(z.string()).nullable().optional(),
    block_status: z.string().nullable().optional(),
  })
  .passthrough();

const gstinSuccessSchema = z
  .object({
    success: z.literal(true),
    gstin: z.string().length(15),
    data: gstinDataSchema,
    credits_remaining: z.number().optional(),
    response_ms: z.number().optional(),
  })
  .passthrough();

const gstinErrorSchema = z
  .object({
    success: z.literal(false),
    error: z.string().min(1),
  })
  .passthrough();

export type GstinApiResponse = z.infer<typeof gstinSuccessSchema>;

export async function lookupGstinLive(
  input: string,
): Promise<{ result: GstnResult; response: GstinApiResponse }> {
  const gstin = gstinInputSchema.parse(input);
  const apiKey = process.env.GSTIN_API_KEY;
  if (!apiKey) {
    throw new GstnVerificationError(
      "GSTIN_API_KEY is not configured.",
      "configuration",
    );
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(
        `https://www.gstinapi.in/v1/gstin/${encodeURIComponent(gstin)}`,
        {
          method: "GET",
          headers: { "x-api-key": apiKey, Accept: "application/json" },
          signal: AbortSignal.timeout(5_000),
          cache: "no-store",
        },
      );
    } catch (error) {
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        continue;
      }
      const detail = error instanceof Error ? error.message : "Network error";
      throw new GstnVerificationError(
        `GSTIN provider request failed: ${detail}`,
        "upstream",
      );
    }

    if (!response.ok) {
      if (
        attempt === 0 &&
        (response.status === 429 || response.status === 502)
      ) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        continue;
      }

      let message = `GSTIN provider returned HTTP ${response.status}.`;
      try {
        const body: unknown = await response.json();
        const parsedError = gstinErrorSchema.safeParse(body);
        if (parsedError.success) message = parsedError.data.error;
      } catch {
        // Keep the HTTP status as the surfaced error when no JSON error body exists.
      }
      throw new GstnVerificationError(message, "upstream");
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new GstnVerificationError(
        "GSTIN provider returned invalid JSON.",
        "upstream",
      );
    }
    const parsed = gstinSuccessSchema.safeParse(body);
    if (!parsed.success) {
      throw new GstnVerificationError(
        "GSTIN provider returned a response that did not match its documented schema.",
        "upstream",
      );
    }
    if (parsed.data.gstin !== gstin || parsed.data.data.gstin !== gstin) {
      throw new GstnVerificationError(
        "GSTIN provider response did not match the requested GSTIN.",
        "upstream",
      );
    }

    return {
      result: {
        status: parsed.data.data.status,
        name: parsed.data.data.legal_name,
      },
      response: parsed.data,
    };
  }

  throw new GstnVerificationError(
    "GSTIN provider request failed after one retry.",
    "upstream",
  );
}
