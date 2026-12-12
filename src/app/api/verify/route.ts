import { verifyRequestSchema } from "@/schemas/api";
import { readJsonBody, logServerError } from "@/lib/security/request";
import { rateLimitRequest } from "@/lib/security/rate-limiter";
import { verifyCertificate } from "@/lib/verify";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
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
      { error: "Something went wrong." },
      { status: 500 },
    );
  }
}
