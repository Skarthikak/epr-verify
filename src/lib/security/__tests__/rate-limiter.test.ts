import { describe, expect, it, vi } from "vitest";
import { rateLimitRequest } from "@/lib/security/rate-limiter";

describe("rateLimitRequest", () => {
  it("allows ten verification requests and rejects the eleventh", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NODE_ENV", "test");
    const request = new Request("http://localhost/api/verify", {
      headers: { "x-real-ip": "198.51.100.10" },
    });

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await expect(rateLimitRequest(request, "verify-test", 10)).resolves
        .toMatchObject({ allowed: true });
    }

    await expect(rateLimitRequest(request, "verify-test", 10)).resolves
      .toMatchObject({ allowed: false });
    vi.unstubAllEnvs();
  });
});
