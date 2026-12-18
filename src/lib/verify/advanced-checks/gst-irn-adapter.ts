import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { logServerError } from "@/lib/security/request";
import { gstnIrnCache } from "@/lib/schema";
import { checkGstIrn } from "./gst-irn";

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export async function checkGstIrnWithCache(input: {
  irn: string | null;
  pwpGstin: string;
  piboGstin: string | null;
}) {
  if (!input.irn || !input.pwpGstin || !input.piboGstin) {
    return checkGstIrn({
      irn: input.irn,
      pwpGstin: input.pwpGstin,
      piboGstin: input.piboGstin ?? "",
    });
  }

  const db = await getDb();
  try {
    const [cached] = await db
      .select()
      .from(gstnIrnCache)
      .where(eq(gstnIrnCache.irn, input.irn))
      .limit(1);
    if (
      cached &&
      Date.now() - cached.verifiedAt.getTime() < CACHE_TTL_MS
    ) {
      const valid =
        cached.valid &&
        cached.sellerGstin === input.pwpGstin &&
        cached.buyerGstin === input.piboGstin;
      return {
        check: "gst_irn",
        status: valid ? "pass" as const : "fail" as const,
        reason: valid
          ? "Cached IRN signature and invoice parties are valid."
          : "Cached IRN signature or invoice parties do not match.",
        evidence: {
          sellerGstin: cached.sellerGstin,
          buyerGstin: cached.buyerGstin,
          valid: cached.valid,
          cachedAt: cached.verifiedAt.toISOString(),
        },
      };
    }
  } catch (error) {
    logServerError("GST IRN cache read failed", error);
  }

  const result = await checkGstIrn({
    irn: input.irn,
    pwpGstin: input.pwpGstin,
    piboGstin: input.piboGstin,
  });
  const evidence = result.evidence;
  if (
    typeof evidence === "object" &&
    evidence !== null &&
    typeof evidence.sellerGstin === "string" &&
    typeof evidence.buyerGstin === "string" &&
    typeof evidence.signatureValid === "boolean"
  ) {
    try {
      await db
        .insert(gstnIrnCache)
        .values({
          irn: input.irn,
          sellerGstin: evidence.sellerGstin,
          buyerGstin: evidence.buyerGstin,
          valid: evidence.signatureValid,
          verifiedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: gstnIrnCache.irn,
          set: {
            sellerGstin: evidence.sellerGstin,
            buyerGstin: evidence.buyerGstin,
            valid: evidence.signatureValid,
            verifiedAt: new Date(),
          },
        });
    } catch (error) {
      logServerError("GST IRN cache write failed", error);
    }
  }
  return result;
}
