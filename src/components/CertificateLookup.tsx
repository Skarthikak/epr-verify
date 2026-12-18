"use client";

import { useEffect, useState } from "react";
import { verificationResponseSchema } from "@/schemas/verification";
import VerdictBadge from "@/components/VerdictBadge";

type CertificateLookupProps = {
  certId: string;
};

function displayValue(value: unknown): string | null {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  return null;
}

export default function CertificateLookup({
  certId,
}: CertificateLookupProps) {
  const [result, setResult] = useState<
    ReturnType<typeof verificationResponseSchema.parse> | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certId: encodeURIComponent(certId) }),
    })
      .then(async (response) => {
        const payload: unknown = await response.json();
        const parsed = verificationResponseSchema.safeParse(payload);
        if (!parsed.success) {
          throw new Error("The verification service returned an invalid response.");
        }
        if (!cancelled) setResult(parsed.data);
      })
      .catch(() => {
        if (!cancelled) {
          setError("The verification service could not be reached.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [certId]);

  const reportHref = `mailto:support@eprverify.example?subject=${encodeURIComponent(
    `Issue reported for certificate ${certId}`,
  )}`;

  return (
    <main className="app-main app-main--center">
      <div className="content-width content-width--compact">
        <p className="qr-header">EPR Verify</p>
        {result ? (
          <>
            <div className="flex justify-center">
              <VerdictBadge verdict={result.status} size="large" />
            </div>
            <section className="panel mt-6" aria-label="Certificate details">
              <h1 className="section-title">Certificate verification</h1>
              <dl className="detail-list">
                <div className="detail-row">
                  <dt>Certificate ID</dt>
                  <dd className="monospace">{certId}</dd>
                </div>
                {result.data
                  ? Object.entries(result.data).map(([key, value]) => {
                      const rendered = displayValue(value);
                      return rendered ? (
                        <div className="detail-row" key={key}>
                          <dt>{key.replaceAll(/([A-Z])/g, " $1")}</dt>
                          <dd>{rendered}</dd>
                        </div>
                      ) : null;
                    })
                  : null}
              </dl>
              {result.reason || result.message || result.hint ? (
                <p className="qr-explanation mt-4">
                  {result.reason ?? result.message ?? result.hint}
                </p>
              ) : null}
              {result.notes?.map((note) => (
                <p className="qr-explanation mt-3" key={note}>
                  {note}
                </p>
              ))}
            </section>
          </>
        ) : (
          <section className="panel mt-6" aria-live="polite">
            <h1 className="section-title">Certificate verification</h1>
            <p className="mt-3 text-secondary">
              {error ?? "Checking the certificate record…"}
            </p>
            <p className="mt-3 font-mono">{certId}</p>
          </section>
        )}
        <p className="qr-explanation mt-6">
          This check reports the evidence currently available to this service.
          It is not a government certification and does not prove that physical
          recycling occurred.
        </p>
        <a href={reportHref} className="btn btn--secondary btn--full mt-6">
          Report issue
        </a>
        <p className="qr-powered">Powered by EPR Verify</p>
      </div>
    </main>
  );
}
