export class GstnVerificationError extends Error {
  constructor(
    message: string,
    readonly kind: "configuration" | "upstream",
  ) {
    super(message);
    this.name = "GstnVerificationError";
  }
}

export async function verifyGstin(
  gstin: string,
): Promise<{ status: string; name?: string }> {
  void gstin;
  if (!process.env.GSP_API_KEY || !process.env.GSP_BASE_URL) {
    throw new GstnVerificationError(
      "GSTIN GSP credentials are not configured.",
      "configuration",
    );
  }

  throw new GstnVerificationError(
    "The configured GSTIN GSP adapter is not implemented.",
    "configuration",
  );
}
