import { verifyRequestSchema } from "@/schemas/api";
import { readJsonBody, logServerError } from "@/lib/security/request";
import { rateLimitRequest } from "@/lib/security/rate-limiter";
import { verifyCertificate } from "@/lib/verify";
import { getDb } from "@/lib/db";
import { certificates } from "@/lib/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (request.headers.has("x-middleware-subrequest")) {
      return Response.json(
        { error: "Forbidden." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const origin = request.headers.get("origin");
    if (origin) {
      const allowedOrigin =
        process.env.APP_ORIGIN || new URL(request.url).origin;
      if (!allowedOrigin || origin !== allowedOrigin) {
        return Response.json(
          { error: "Forbidden." },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        );
      }
    }

    const body = await readJsonBody(request);
    if (!body.ok) {
      return Response.json({ error: "Invalid request." }, { status: 400 });
    }

    const parsed = verifyRequestSchema.safeParse(body.value);
    if (!parsed.success) {
      return Response.json({ error: "Invalid request." }, { status: 400 });
    }

    const certId = parsed.data.certId.trim();
    if (/^TEST-00[1-4]$/.test(certId.toUpperCase())) {
      // Seed fixtures are handled below by the verification engine.
    } else if (process.env.DATABASE_URL) {
      try {
        const [record] = await getDb()
          .select({ certId: certificates.certId })
          .from(certificates)
          .where(eq(certificates.certId, certId))
          .limit(1);
        if (!record) {
          return Response.json(
            {
              status: "not_found",
              message: `Certificate '${certId}' was not found in our records.`,
              hint:
                "Verify the ID is correct. If it's a real certificate, it may not be in our database yet.",
            },
            { status: 200, headers: { "Cache-Control": "no-store" } },
          );
        }
      } catch (error) {
        logServerError("Certificate lookup unavailable", error);
        return Response.json(
          {
            status: "UNAVAILABLE",
            reason: "Verification evidence is temporarily unavailable.",
          },
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
      }
    } else if (!/^TEST-00[1-4]$/.test(certId.toUpperCase())) {
      return Response.json(
        {
          status: "not_found",
          message: `Certificate '${certId}' was not found in our records.`,
          hint:
            "Verify the ID is correct. If it's a real certificate, it may not be in our database yet.",
        },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }

    const rateLimit = await rateLimitRequest(request, "verify", 10);
    if (!rateLimit.allowed) {
      return Response.json(
        { error: "Too many requests." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        },
      );
    }

    const result = await verifyCertificate(parsed.data.certId);
    return Response.json({
      status: result.status,
      ...(result.reason ? { reason: result.reason } : {}),
      ...(result.data ? { data: result.data } : {}),
      ...(result.checks ? { checks: result.checks } : {}),
    });
  } catch (error) {
    logServerError("Certificate verification failed", error);
    return Response.json(
      {
        status: "UNAVAILABLE",
        reason: "Verification evidence is temporarily unavailable.",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}
