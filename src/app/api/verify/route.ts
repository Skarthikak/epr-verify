import { verifyRequestSchema } from "@/schemas/api";
import { readJsonBody, logServerError } from "@/lib/security/request";
import { rateLimitRequest } from "@/lib/security/rate-limiter";
import { verifyCertificate } from "@/lib/verify";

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
