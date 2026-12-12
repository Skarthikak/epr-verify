export class GstnVerificationError extends Error {
  constructor(
    message: string,
    readonly kind: "configuration" | "upstream",
  ) {
    super(message);
    this.name = "GstnVerificationError";
  }
}
