import { z } from "zod";
import type { AdvancedCheckResult } from "./types";

const irnResponseSchema = z.object({
  signatureValid: z.boolean(),
  sellerGstin: z.string().min(1),
  buyerGstin: z.string().min(1),
});

export type IrnResponse = z.infer<typeof irnResponseSchema>;
type IrnFetcher = (irn: string, signal: AbortSignal) => Promise<unknown>;

const FAILURE_LIMIT = 5;
const OPEN_MS = 60_000;
let consecutiveFailures = 0;
let circuitOpenedUntil = 0;

async function fetchIrn(irn: string, signal: AbortSignal): Promise<unknown> {
  const endpoint = process.env.GSTN_IRN_API_URL;
  if (!endpoint) throw new Error("GST IRN endpoint is not configured");
  const url = new URL(endpoint);
  if (url.protocol !== "https:") {
    throw new Error("GST IRN endpoint must use HTTPS");
  }
  url.searchParams.set("irn", irn);
  const response = await fetch(url, {
    signal,
    redirect: "error",
    headers: {
      Accept: "application/json",
      ...(process.env.GSTN_IRN_API_TOKEN
        ? { Authorization: `Bearer ${process.env.GSTN_IRN_API_TOKEN}` }
        : {}),
    },
  });
  if (!response.ok) throw new Error(`IRN provider returned ${response.status}`);
  return response.json();
}

export function resetIrnCircuitBreaker() {
  consecutiveFailures = 0;
  circuitOpenedUntil = 0;
}

export async function checkGstIrn(input: {
  irn: string | null;
  pwpGstin: string;
  piboGstin: string;
  fetcher?: IrnFetcher;
  now?: () => number;
}): Promise<AdvancedCheckResult> {
  if (!input.irn || !input.pwpGstin || !input.piboGstin) {
    return {
      check: "gst_irn",
      status: "unavailable",
      reason: "No linked GST e-invoice IRN is available.",
    };
  }
  if (!input.fetcher && !process.env.GSTN_IRN_API_URL) {
    return {
      check: "gst_irn",
      status: "unavailable",
      reason: "GST IRN provider is not configured.",
    };
  }
  const now = input.now ?? Date.now;
  if (now() < circuitOpenedUntil) {
    return {
      check: "gst_irn",
      status: "unavailable",
      reason: "GST IRN verification circuit breaker is open.",
    };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const raw = await (input.fetcher ?? fetchIrn)(input.irn, controller.signal);
    const parsed = irnResponseSchema.safeParse(raw);
    if (!parsed.success) throw new Error("GST IRN provider response is invalid");
    consecutiveFailures = 0;
    const valid =
      parsed.data.signatureValid &&
      parsed.data.sellerGstin === input.pwpGstin &&
      parsed.data.buyerGstin === input.piboGstin;
    return {
      check: "gst_irn",
      status: valid ? "pass" : "fail",
      reason: valid
        ? "IRN signature and invoice parties are valid."
        : "IRN signature is invalid or invoice parties do not match.",
      evidence: parsed.data,
    };
  } catch {
    consecutiveFailures += 1;
    if (consecutiveFailures >= FAILURE_LIMIT) {
      circuitOpenedUntil = now() + OPEN_MS;
      consecutiveFailures = 0;
    }
    return {
      check: "gst_irn",
      status: "unavailable",
      reason: "GST IRN verification is unavailable.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
