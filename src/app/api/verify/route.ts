import { verifyRequestSchema } from "@/schemas/api";
import { readJsonBody, logServerError } from "@/lib/security/request";
import { rateLimitRequest } from "@/lib/security/rate-limiter";
import {
  InvalidCertificateIdError,
  verifyCertificate,
} from "@/lib/verify/engine";
import { toPublicVerificationResponse } from "@/lib/verify/public-response";

export const runtime = "nodejs";

function responseStatus(status: string) {
  if (status === "NOT_FOUND") return 404;
  if (status === "UNAVAILABLE") return 503;
  return 200;
}

export async function POST(request: Request) {
  try {
    if (request.headers.has("x-middleware-subrequest")) {
      return Response.json(
        { error: "Forbidden.", reasonCode: "FORBIDDEN" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const origin = request.headers.get("origin");
    if (origin) {
      const allowedOrigin =
        process.env.APP_ORIGIN || new URL(request.url).origin;
      if (origin !== allowedOrigin) {
        return Response.json(
          { error: "Forbidden.", reasonCode: "ORIGIN_MISMATCH" },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        );
      }
    }

    const body = await readJsonBody(request);
    if (!body.ok) {
      return Response.json(
        { error: "Invalid request body.", reasonCode: "INVALID_JSON_BODY" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const parsed = verifyRequestSchema.safeParse(body.value);
    if (!parsed.success) {
      return Response.json(
        {
          error: "Invalid certificate ID.",
          reasonCode: "INVALID_CERTIFICATE_ID",
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const rateLimit = await rateLimitRequest(request, "verify", 10);
    if (!rateLimit.allowed) {
      return Response.json(
        { error: "Too many requests.", reasonCode: "RATE_LIMITED" },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(rateLimit.retryAfterSeconds),
          },
        },
      );
    }

    const result = await verifyCertificate(parsed.data.certId, {
      refreshRequested: parsed.data.refresh,
    });
    const publicResult = toPublicVerificationResponse(result);
    return Response.json(publicResult, {
      status: responseStatus(publicResult.status),
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof InvalidCertificateIdError) {
      return Response.json(
        {
          error: "Invalid certificate ID.",
          reasonCode: "INVALID_CERTIFICATE_ID",
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    logServerError("Certificate verification request failed", error);
    return Response.json(
      {
        status: "UNAVAILABLE",
        reasonCode: "VERIFICATION_SERVICE_UNAVAILABLE",
        message: "The verification service is temporarily unavailable.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
