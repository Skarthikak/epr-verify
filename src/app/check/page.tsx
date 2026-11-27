"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import {
  verificationResultSchema,
  type VerificationResult,
} from "@/lib/contracts";

export default function CheckPage() {
  const [certId, setCertId] = useState("");
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setResult(null);
    setError(null);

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
            : "Verification is temporarily unavailable.";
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
    <main className="min-h-screen">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link
          href="/"
          className="flex items-center gap-3"
          aria-label="EPR Verify home"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-700 text-sm font-bold text-white">
            EV
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-950">
            EPR Verify
          </span>
        </Link>
        <Link
          href="/"
          className="text-sm font-semibold text-slate-600 transition hover:text-emerald-800"
        >
          Home
        </Link>
      </header>

      <section className="mx-auto w-full max-w-3xl px-6 pb-24 pt-12">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-800">
          Public certificate check
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
          Verify an EPR certificate
        </h1>
        <p className="mt-4 max-w-2xl leading-7 text-slate-600">
          Enter the certificate reference to check its processor, operating
          consent, GST registration, and 12-month capacity status.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-9 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <label
            htmlFor="certId"
            className="block text-sm font-semibold text-slate-900"
          >
            Certificate reference
          </label>
          <p id="certId-hint" className="mt-1.5 text-sm text-slate-500">
            Enter the external certificate ID exactly as issued.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input
              id="certId"
              name="certId"
              type="text"
              autoComplete="off"
              maxLength={128}
              required
              aria-describedby="certId-hint"
              value={certId}
              onChange={(event) => setCertId(event.target.value)}
              placeholder="e.g. EPR-CERT-2026-001"
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-12 rounded-xl bg-emerald-800 px-6 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-70"
            >
              {isSubmitting ? "Checking…" : "Verify certificate"}
            </button>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            A live GST registration lookup is performed when the certificate
            reaches that check and may use GSTIN API credits.
          </p>
        </form>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-950"
          >
            {error}
          </div>
        )}

        {result && (
          <section
            aria-live="polite"
            className={`mt-6 rounded-2xl border p-6 ${
              result.status === "VERIFIED"
                ? "border-emerald-300 bg-emerald-50"
                : "border-rose-200 bg-rose-50"
            }`}
          >
            <div className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className={`flex size-10 shrink-0 items-center justify-center rounded-full text-lg font-bold ${
                  result.status === "VERIFIED"
                    ? "bg-emerald-700 text-white"
                    : "bg-rose-700 text-white"
                }`}
              >
                {result.status === "VERIFIED" ? "✓" : "!"}
              </span>
              <div className="min-w-0">
                <h2
                  className={`text-xl font-semibold ${
                    result.status === "VERIFIED"
                      ? "text-emerald-950"
                      : "text-rose-950"
                  }`}
                >
                  {result.status === "VERIFIED"
                    ? "Certificate verified"
                    : "Certificate flagged"}
                </h2>
                {result.status === "FLAGGED" && (
                  <p className="mt-2 text-sm leading-6 text-rose-950">
                    {result.reason.message}
                  </p>
                )}
                {result.data && (
                  <dl className="mt-5 grid gap-4 border-t border-current/10 pt-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        PIBO
                      </dt>
                      <dd className="mt-1 font-medium text-slate-950">
                        {result.data.piboName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Recycled content
                      </dt>
                      <dd className="mt-1 font-medium text-slate-950">
                        {result.data.recycledContent}%
                      </dd>
                    </div>
                  </dl>
                )}
              </div>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-600">
              This result reflects records available at the time of this check;
              it is not a government-issued determination.
            </p>
          </section>
        )}
      </section>
    </main>
  );
}
