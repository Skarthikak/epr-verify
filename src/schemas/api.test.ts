import { describe, expect, it } from "vitest";
import { signInRequestSchema, verifyRequestSchema } from "@/schemas/api";

describe("API request schemas", () => {
  it("normalizes and decodes certificate identifiers", () => {
    expect(
      verifyRequestSchema.parse({ certId: " cert%2d01 " }),
    ).toEqual({ certId: "CERT-01" });
  });

  it("rejects malformed or oversized certificate identifiers", () => {
    expect(
      verifyRequestSchema.safeParse({ certId: "C".repeat(129) }).success,
    ).toBe(false);
    expect(
      verifyRequestSchema.safeParse({ certId: "CERT%ZZ" }).success,
    ).toBe(false);
    expect(
      verifyRequestSchema.safeParse({ certId: "CERT ID" }).success,
    ).toBe(false);
  });

  it("validates and sanitizes sign-in email addresses", () => {
    expect(
      signInRequestSchema.parse({
        email: " <b>person@example.com</b> ",
        password: "pass<word>",
      }),
    ).toEqual({ email: "person@example.com", password: "pass<word>" });
  });
});
