"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";

const verificationResultSchema = z.object({
  status: z.enum(["VERIFIED", "FLAGGED"]),
  reason: z.string().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

type VerificationResult = z.infer<typeof verificationResultSchema>;

const verificationSteps = [
  "Certificate ID exists in the database",
  "PWP is ACTIVE",
  "CTO is not expired",
  "GSTIN is active",
  "Issued quantity is within registered capacity (12-month window)",
  "No duplicate externalId",
];

export default function CheckPage() {
  const [certId, setCertId] = useState("");
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certId }),
      });
      const payload: unknown = await response.json();

      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "Verification failed. Please try again.";
        setError(message);
        return;
      }

      const parsed = verificationResultSchema.safeParse(payload);
      if (!parsed.success) {
        setError("The verification service returned an unexpected response.");
        return;
      }

      setResult(parsed.data);
    } catch {
      setError("Could not reach the verification service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-md">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">
            EPR Verify
          </p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
            Certificate verification
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Enter a certificate ID to check its verification status.
          </p>

          <form onSubmit={handleSubmit} className="mt-6">
            <label
              htmlFor="certId"
              className="block text-sm font-medium text-slate-900"
            >
              Certificate ID
            </label>
            <input
              id="certId"
              name="certId"
              type="text"
              autoComplete="off"
              maxLength={128}
              required
              value={certId}
              onChange={(event) => setCertId(event.target.value)}
              className="mt-2 min-h-12 w-full rounded-lg border border-slate-300 px-3 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
              placeholder="Enter certificate ID"
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-70"
            >
              {isSubmitting && (
                <span
                  aria-hidden="true"
                  className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />
              )}
              {isSubmitting ? "Verifying..." : "Verify"}
            </button>
          </form>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
            >
              {error}
            </p>
          )}

          {result && (
            <section
              aria-live="polite"
              className={`mt-5 rounded-lg border p-4 ${
                result.status === "VERIFIED"
                  ? "border-emerald-300 bg-emerald-50"
                  : "border-red-300 bg-red-50"
              }`}
            >
              <p
                className={`font-semibold ${
                  result.status === "VERIFIED"
                    ? "text-emerald-800"
                    : "text-red-800"
                }`}
              >
                {result.status}
              </p>
              {result.status === "FLAGGED" && (
                <p className="mt-1 text-sm leading-6 text-red-900">
                  {result.reason ?? "No reason provided."}
                </p>
              )}
            </section>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-950">How it works</h2>
          <ol className="mt-4 space-y-3">
            {verificationSteps.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-6 text-slate-700">
                <span className="font-semibold text-emerald-800">
                  {index + 1}.
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
