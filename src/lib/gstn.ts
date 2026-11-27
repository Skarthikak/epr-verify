import { z } from "zod";

const taxpayerResponseSchema = z.object({
  taxpayer_data: z.object({
    gstin: z.string().min(1),
    status: z.string().min(1),
  }),
});

export class GstnVerificationError extends Error {
  constructor(
    message: string,
    readonly kind: "configuration" | "upstream",
  ) {
    super(message);
    this.name = "GstnVerificationError";
  }
}

export async function verifyGstin(gstin: string) {
  const apiKey = process.env.GSTIN_API_KEY;
  if (!apiKey) {
    throw new GstnVerificationError(
      "GSTIN verification is not configured yet.",
      "configuration",
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const response = await fetch(
      `https://gstinapi.com/api/get-taxpayer-info/${encodeURIComponent(gstin)}`,
      {
        method: "GET",
        headers: { "x-api-key": apiKey },
        cache: "no-store",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      throw new GstnVerificationError(
        `GSTIN verification provider returned HTTP ${response.status}.`,
        "upstream",
      );
    }

    const payload: unknown = await response.json();
    const parsed = taxpayerResponseSchema.safeParse(payload);
    if (!parsed.success) {
      throw new GstnVerificationError(
        "GSTIN verification provider returned an unexpected response.",
        "upstream",
      );
    }

    if (
      parsed.data.taxpayer_data.gstin.trim().toUpperCase() !==
      gstin.trim().toUpperCase()
    ) {
      throw new GstnVerificationError(
        "GSTIN verification provider returned a different GSTIN.",
        "upstream",
      );
    }

    return {
      gstin: parsed.data.taxpayer_data.gstin,
      status: parsed.data.taxpayer_data.status,
    };
  } catch (error) {
    if (error instanceof GstnVerificationError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new GstnVerificationError(
        "GSTIN verification provider timed out.",
        "upstream",
      );
    }

    throw new GstnVerificationError(
      "Could not reach the GSTIN verification provider.",
      "upstream",
    );
  } finally {
    clearTimeout(timeout);
  }
}
