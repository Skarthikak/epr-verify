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
  // TODO: Replace with gstinapi.com GSP call in Stage 1 week 2
  return { status: "ACTIVE" };
}
