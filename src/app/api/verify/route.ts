import { verifyRequestSchema } from "@/schemas/api";
import { readJsonBody, logServerError } from "@/lib/security/request";
import { rateLimitRequest } from "@/lib/security/rate-limiter";
import {
  getSeedCertificateResult,
  verifyCertificate,
} from "@/lib/verify/engine";
import { getDb } from "@/lib/db";
import { certificates, realPwpRecords } from "@/lib/schema";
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
    const seedResult = getSeedCertificateResult(certId);
    if (seedResult) {
      return Response.json(seedResult, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    } else if (process.env.DATABASE_URL) {
      try {
        const db = getDb();
        const isUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            certId,
          );
        const [pwpRecord] = isUuid
          ? await db
              .select({ id: realPwpRecords.id })
              .from(realPwpRecords)
              .where(eq(realPwpRecords.id, certId))
              .limit(1)
          : [];
        const [record] = pwpRecord
          ? [pwpRecord]
          : await db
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
            message: "Database temporarily unreachable. Try again later.",
          },
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
      }
    } else {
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

    const result = await verifyCertificate(parsed.data.certId, {
      refreshRequested: parsed.data.refresh,
    });
    return Response.json({
      status: result.status,
      ...(result.reason ? { reason: result.reason } : {}),
      ...(result.message ? { message: result.message } : {}),
      ...(result.hint ? { hint: result.hint } : {}),
      ...(result.notes ? { notes: result.notes } : {}),
      ...(result.pendingFields
        ? { pendingFields: result.pendingFields }
        : {}),
      ...(result.stale !== undefined ? { stale: result.stale } : {}),
      ...(result.data ? { data: result.data } : {}),
      ...(result.checks ? { checks: result.checks } : {}),
    });
  } catch (error) {
    logServerError("Certificate verification failed", error);
    return Response.json(
      {
        status: "UNAVAILABLE",
        message: "Database temporarily unreachable. Try again later.",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }
}
