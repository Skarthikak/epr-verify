import { describe, expect, it } from "vitest";
import { toPublicVerificationResponse } from "@/lib/verify/public-response";

describe("public verification response", () => {
  it("masks GSTIN and omits operator notes and evidence", () => {
    const rawGstin = "27ABCDE1234F1Z5";
    const response = toPublicVerificationResponse({
      status: "SOURCE_VERIFIED",
      reason: "A public processor registry row was found.",
      data: {
        unitName: "Example processor",
        gstin: rawGstin,
        factCheckNotes: "Internal operator note",
        factCheckStatus: "unverifiable",
      },
      checks: [
        {
          check: "gstin_status",
          status: "pass",
          reason: "Raw internal check detail",
          evidence: rawGstin,
        },
      ],
    });

    const serialized = JSON.stringify(response);
    expect(response.data).toMatchObject({
      unitName: "Example processor",
      maskedGstin: "27********1Z5",
    });
    expect(response.checks?.[0]).toMatchObject({
      check: "gstin_status",
      status: "pass",
      reason: "No blocking issue was identified by this check.",
    });
    expect(serialized).not.toContain(rawGstin);
    expect(serialized).not.toContain("Internal operator note");
    expect(serialized).not.toContain("Raw internal check detail");
    expect(serialized).not.toContain("factCheckStatus");
  });

  it("keeps unavailable results distinct and exposes only a stable reason code", () => {
    const response = toPublicVerificationResponse({
      status: "UNAVAILABLE",
      reasonCode: "DATABASE_UNAVAILABLE",
      message: "postgres://private-host/secret",
      reason: "driver error containing sensitive details",
    });

    expect(response).toMatchObject({
      status: "UNAVAILABLE",
      reasonCode: "DATABASE_UNAVAILABLE",
      message: "The verification service is temporarily unavailable.",
    });
    expect(JSON.stringify(response)).not.toContain("private-host");
    expect(JSON.stringify(response)).not.toContain("driver error");
  });
  it("returns a persisted verification reference without exposing internal check evidence", () => {
    const response = toPublicVerificationResponse({
      status: "VERIFIED",
      verificationRunId: "3f7a1a0e-2f2c-4d85-9c25-8a52c0e3f5d1",
      verifiedAt: "2026-12-30T10:00:00.000Z",
      checks: [{
        check: "certificate_registry",
        status: "pass",
        reason: "Internal database row id 123",
        evidence: "private evidence payload",
      }],
    });
    expect(response).toMatchObject({
      status: "VERIFIED",
      verificationRunId: "3f7a1a0e-2f2c-4d85-9c25-8a52c0e3f5d1",
      verifiedAt: "2026-12-30T10:00:00.000Z",
    });
    expect(JSON.stringify(response)).not.toContain("private evidence payload");
    expect(JSON.stringify(response)).not.toContain("Internal database row id");
  });

});