import { beforeEach, describe, expect, it, vi } from "vitest";

const { logServerErrorMock, rateLimitRequestMock, verifyCertificateMock } =
  vi.hoisted(() => ({
    logServerErrorMock: vi.fn(),
    rateLimitRequestMock: vi.fn(),
    verifyCertificateMock: vi.fn(),
  }));

vi.mock("@/lib/security/request", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/security/request")>();
  return { ...actual, logServerError: logServerErrorMock };
});
vi.mock("@/lib/security/rate-limiter", () => ({
  rateLimitRequest: rateLimitRequestMock,
}));
vi.mock("@/lib/verify/engine", () => ({
  InvalidCertificateIdError: class InvalidCertificateIdError extends Error {},
  verifyCertificate: verifyCertificateMock,
}));

import { POST } from "@/app/api/verify/route";

function request(body: unknown) {
  return new Request("https://epr.example/api/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/verify", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rateLimitRequestMock.mockResolvedValue({
      allowed: true,
      retryAfterSeconds: 0,
    });
  });

  it("returns a genuine miss as 404, not unavailable", async () => {
    verifyCertificateMock.mockResolvedValue({
      status: "NOT_FOUND",
      reasonCode: "CERTIFICATE_NOT_FOUND",
      checks: [],
    });

    const response = await POST(request({ certId: "unknown-001" }));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      status: "NOT_FOUND",
      reasonCode: "CERTIFICATE_NOT_FOUND",
    });
  });

  it("returns unavailable as 503 with a stable code and no raw error text", async () => {
    verifyCertificateMock.mockResolvedValue({
      status: "UNAVAILABLE",
      reasonCode: "DATABASE_UNAVAILABLE",
      message: "postgres://internal-host/private",
    });

    const response = await POST(request({ certId: "CERT-001" }));
    const payload = await response.json();
    expect(response.status).toBe(503);
    expect(payload).toMatchObject({
      status: "UNAVAILABLE",
      reasonCode: "DATABASE_UNAVAILABLE",
    });
    expect(JSON.stringify(payload)).not.toContain("internal-host");
  });

  it("validates and normalizes IDs before rate limiting or lookup", async () => {
    const response = await POST(request({ certId: "bad id" }));
    expect(response.status).toBe(400);
    expect(rateLimitRequestMock).not.toHaveBeenCalled();
    expect(verifyCertificateMock).not.toHaveBeenCalled();
  });
});
