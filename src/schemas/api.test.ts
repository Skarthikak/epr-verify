import { describe, expect, it } from "vitest";
import { signInRequestSchema, verifyRequestSchema } from "@/schemas/api";

describe("API request schemas", () => {
  it("strips HTML and trims certificate identifiers", () => {
    expect(
      verifyRequestSchema.parse({ certId: " <b>CERT-01</b> " }),
    ).toEqual({ certId: "CERT-01" });
  });

  it("rejects certificate identifiers beyond the sanitized limit", () => {
    expect(
      verifyRequestSchema.safeParse({ certId: "C".repeat(129) }).success,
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
