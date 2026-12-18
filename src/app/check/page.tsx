"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import CheckResultCard from "@/components/CheckResultCard";
import ProgressBar from "@/components/ProgressBar";
import StatusDot from "@/components/StatusDot";
import VerdictBadge from "@/components/VerdictBadge";
import { normalizeCertificateId } from "@/lib/verify/certificate-id";

const verificationResultSchema = z.object({
  status: z.enum([
    "VERIFIED",
    "FLAGGED",
    "EXPIRED",
    "REVOKED",
    "UNAVAILABLE",
    "NOT_FOUND",
    "SOURCE_VERIFIED",
  ]),
  reasonCode: z.string().optional(),
  reason: z.string().optional(),
  message: z.string().optional(),
  hint: z.string().optional(),
  notes: z.array(z.string()).optional(),
  pendingFields: z.array(z.string()).optional(),
  stale: z.boolean().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
  checks: z
    .array(
      z.object({
        check: z.string(),
        name: z.string().optional(),
        status: z.enum([
          "pass",
          "fail",
          "flag",
          "pending",
          "warning",
          "unavailable",
        ]),
        reason: z.string(),
      }),
    )
    .optional(),
});
const verificationErrorSchema = z.object({
  error: z.string(),
  reasonCode: z.string().regex(/^[A-Z0-9_]{2,64}$/),
});

const sampleRecordsResponseSchema = z.object({
  samples: z.array(
    z.object({
      id: z.string().uuid(),
      unitName: z.string(),
      stateCode: z.string(),
      sourceName: z.string(),
      fetchedAt: z.string(),
    }),
  ),
  totalRecords: z.number().int().nonnegative(),
});

type VerificationResult = z.infer<typeof verificationResultSchema>;
type SampleRecordsResponse = z.infer<typeof sampleRecordsResponseSchema>;
type SampleRecord = SampleRecordsResponse["samples"][number];
const ENRICHED_DETAIL_FIELDS = [
  ["ctoName", "CTO name"],
  ["ctoExpiry", "CTO expiry"],
  ["maskedGstin", "GSTIN (masked)"],
  ["registeredCapacityMt", "Registered capacity (MT)"],
  ["issuedLast12MonthsMt", "Issued (last 12 months, MT)"],
  ["validFrom", "Valid from"],
  ["validUntil", "Valid until"],
  ["eprCategory", "EPR category"],
] as const;

type BatchRow = {
  certId: string;
  result: VerificationResult;
  hash: string;
};

function formatSourceName(sourceName: string) {
  return sourceName === "CPCB_PWP_PDF"
    ? "CPCB PWP PDF"
    : sourceName.replaceAll("_", " ");
}

function formatFetchedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatLastVerifiedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
}

export default function CheckPage() {
  const [activeTab, setActiveTab] = useState<"single" | "batch">("single");
  const [certId, setCertId] = useState("");
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [batchInput, setBatchInput] = useState("");
  const [batchRows, setBatchRows] = useState<BatchRow[]>([]);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [isBatchSubmitting, setIsBatchSubmitting] = useState(false);
  const [batchTimestamp, setBatchTimestamp] = useState<string | null>(null);
  const [sampleCertificates, setSampleCertificates] = useState<SampleRecord[]>([]);
  const [sampleRecordCount, setSampleRecordCount] = useState<number | null>(
    null,
  );
  const [samplesUnavailable, setSamplesUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/verify/samples", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Sample records are unavailable.");
        const parsed = sampleRecordsResponseSchema.safeParse(
          await response.json(),
        );
        if (!parsed.success) {
          throw new Error("Sample record response was invalid.");
        }
        if (!cancelled) {
          setSampleCertificates(parsed.data.samples);
          setSampleRecordCount(parsed.data.totalRecords);
        }
      })
      .catch(() => {
        if (!cancelled) setSamplesUnavailable(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function fillSampleCertificate(sampleId: string) {
    setCertId(sampleId);
    setResult(null);
    setError(null);
  }

  function parseCertificateIds(value: string): string[] {
    const candidates = value
      .split(/[\n,]/)
      .map((entry) => entry.trim())
      .filter(Boolean);
    const normalized = candidates.map(normalizeCertificateId);
    if (normalized.some((id) => id === null)) {
      throw new Error("One or more Certificate IDs are invalid.");
    }
    return [...new Set(normalized.filter((id): id is string => id !== null))]
      .slice(0, 25);
  }

  async function parseCsvFile(file: File) {
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setBatchInput("");
      setBatchError("The CSV file is empty.");
      return;
    }

    const header = lines[0].split(",").map((value) => value.trim().toLowerCase());
    const certIndex = header.findIndex((value) => value === "cert_id");
    const startIndex = certIndex >= 0 ? 1 : 0;
    const columnIndex = certIndex >= 0 ? certIndex : 0;
    const certificateIds = lines
      .slice(startIndex)
      .map((line) => line.split(",")[columnIndex]?.trim())
      .filter((entry): entry is string => Boolean(entry));

    setBatchInput([...new Set(certificateIds)].slice(0, 25).join("\n"));
    setBatchError(null);
  }

  async function sha256(value: string): Promise<string> {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  function getDataString(
    verification: VerificationResult,
    key: string,
  ): string | null {
    const value = verification.data?.[key];
    return typeof value === "string" || typeof value === "number"
      ? String(value)
      : null;
  }

  function getProcessorName(row: BatchRow): string {
    return (
      getDataString(row.result, "pwpName") ??
      getDataString(row.result, "unitName") ??
      "Unavailable"
    );
  }

  function getEnrichedValue(row: BatchRow, key: string): string {
    return (
      getDataString(row.result, key) ??
      (typeof row.result.data?.unitName === "string" ? "⏳ Pending" : "—")
    );
  }

  function getCto(row: BatchRow): string {
    return `Name: ${getEnrichedValue(row, "ctoName")} · Expiry: ${getEnrichedValue(row, "ctoExpiry")}`;
  }

  function getValidity(row: BatchRow): string {
    return `From: ${getEnrichedValue(row, "validFrom")} · Until: ${getEnrichedValue(row, "validUntil")}`;
  }

  function getLastVerified(row: BatchRow): string {
    const lastEnrichedAt = getDataString(row.result, "lastEnrichedAt");
    if (lastEnrichedAt) {
      return `${formatLastVerifiedDate(lastEnrichedAt)}${row.result.stale ? " (stale)" : ""}`;
    }
    return typeof row.result.data?.unitName === "string"
      ? "Not yet enriched"
      : "—";
  }

  async function handleBatchVerify() {
    setBatchError(null);
    setBatchRows([]);
    setBatchTimestamp(null);

    let certificateIds: string[];
    try {
      certificateIds = parseCertificateIds(batchInput);
    } catch (error) {
      setBatchError(
        error instanceof Error ? error.message : "Certificate IDs are invalid.",
      );
      return;
    }
    if (certificateIds.length === 0) {
      setBatchError("Enter at least one Certificate ID.");
      return;
    }

    setIsBatchSubmitting(true);
    const nextRows: BatchRow[] = [];

    try {
      for (const id of certificateIds) {
        const response = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ certId: id }),
        });
        const payload: unknown = await response.json();
        const parsed = verificationResultSchema.safeParse(payload);
        const apiError = verificationErrorSchema.safeParse(payload);
        const verifiedResult: VerificationResult = parsed.success
          ? parsed.data
          : apiError.success
            ? {
                status: "UNAVAILABLE",
                reasonCode: apiError.data.reasonCode,
                reason: apiError.data.error,
              }
            : {
              status: "UNAVAILABLE",
              reasonCode: "INVALID_SERVICE_RESPONSE",
              reason: "The verification service returned an unexpected response.",
            };
        const hash = await sha256(
          JSON.stringify({ certId: id, result: verifiedResult }),
        );
        nextRows.push({ certId: id, result: verifiedResult, hash });
      }

      setBatchRows(nextRows);
      setBatchTimestamp(new Date().toISOString());
    } catch {
      setBatchError("Batch verification could not be completed.");
    } finally {
      setIsBatchSubmitting(false);
    }
  }

  function downloadAuditJson() {
    if (batchRows.length === 0) return;
    const summary = {
      generatedAt: batchTimestamp ?? new Date().toISOString(),
      methodology: "EPR Certificate Verification Methodology v1.0",
      summary: {
        verified: batchRows.filter((row) => row.result.status === "VERIFIED")
          .length,
        sourceVerified: batchRows.filter(
          (row) => row.result.status === "SOURCE_VERIFIED",
        ).length,
        flagged: batchRows.filter((row) => row.result.status === "FLAGGED")
          .length,
        expired: batchRows.filter((row) => row.result.status === "EXPIRED")
          .length,
        revoked: batchRows.filter((row) => row.result.status === "REVOKED")
          .length,
        notFound: batchRows.filter((row) => row.result.status === "NOT_FOUND")
          .length,
        unavailable: batchRows.filter(
          (row) => row.result.status === "UNAVAILABLE",
        ).length,
        total: batchRows.length,
        totalTonnage: batchRows.reduce((sum, row) => {
          const quantity = Number(
            getDataString(row.result, "issuedLast12MonthsMT"),
          );
          return sum + (Number.isFinite(quantity) ? quantity : 0);
        }, 0),
      },
      verificationHashes: batchRows.map((row) => ({
        certId: row.certId,
        sha256: row.hash,
      })),
      records: batchRows,
    };
    const blob = new Blob([JSON.stringify(summary, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `epr-verification-audit-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setError(null);
    const normalizedCertId = normalizeCertificateId(certId);
    if (!normalizedCertId) {
      setError("Enter a valid Certificate ID.");
      return;
    }
    setCertId(normalizedCertId);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certId: normalizedCertId }),
      });
      const payload: unknown = await response.json();
      const parsed = verificationResultSchema.safeParse(payload);

      if (parsed.success && (response.status === 404 || response.status === 503)) {
        setResult(parsed.data);
        return;
      }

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

  async function handleRefresh() {
    setError(null);
    setIsRefreshing(true);

    try {
      const normalizedCertId = normalizeCertificateId(certId);
      if (!normalizedCertId) {
        setError("Enter a valid Certificate ID.");
        return;
      }
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ certId: normalizedCertId, refresh: true }),
      });
      const payload: unknown = await response.json();
      const parsed = verificationResultSchema.safeParse(payload);
      if (!parsed.success) {
        setError("Could not refresh this record.");
        return;
      }
      setResult(parsed.data);
    } catch {
      setError("Could not reach the verification service. Please try again.");
    } finally {
      setIsRefreshing(false);
    }
  }

  function verifyAnother() {
    setCertId("");
    setResult(null);
    setError(null);
  }

  return (
    <main className="app-main">
      <div className="content-width content-width--narrow">
        <header className="page-heading">
          <p className="eyebrow">Certificate lookup</p>
          <h1>Verify a Certificate</h1>
          <p>Review the available evidence and the reason behind the result.</p>
        </header>

        <nav className="segmented-control" aria-label="Verification modes">
          <button
            type="button"
            aria-pressed={activeTab === "single"}
            onClick={() => setActiveTab("single")}
          >
            Single certificate
          </button>
          <button
            type="button"
            aria-pressed={activeTab === "batch"}
            onClick={() => setActiveTab("batch")}
          >
            Batch verify
          </button>
        </nav>

        {activeTab === "single" ? (
          <section className="panel" aria-label="Single certificate verification">
            {!result ? (
              <>
                {isSubmitting ? (
                  <ProgressBar />
                ) : (
                  <form onSubmit={handleSubmit} className="form-stack">
                    <div>
                      <label htmlFor="certId" className="field-label">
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
                        className="field"
                        placeholder="Enter certificate ID (e.g., CERT-MH-2024-004521)"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="btn btn--primary btn--full"
                    >
                      Verify <span aria-hidden="true">→</span>
                    </button>
                  </form>
                )}

                {error ? (
                  <p role="alert" className="alert alert--warning mt-4">
                    {error}
                  </p>
                ) : null}

                {!isSubmitting ? (
                  <>
                    <p className="mt-4 text-center text-xs text-muted">
                      Or choose a real PWP record
                    </p>
                    {sampleCertificates.length ? (
                      <div className="sample-list mt-3">
                        {sampleCertificates.map((sample) => (
                          <div key={sample.id}>
                            <button
                              type="button"
                              className="sample-chip"
                              onClick={() => fillSampleCertificate(sample.id)}
                            >
                              {sample.unitName} — {sample.stateCode}
                            </button>
                          </div>
                        ))}
                        <p className="mt-1 text-center text-xs text-muted">
                          Source: CPCB PWP Registration List · Fetched:{" "}
                          {formatFetchedDate(sampleCertificates[0].fetchedAt)} ·{" "}
                          {sampleRecordCount?.toLocaleString("en-IN") ?? "—"}{" "}
                          records total
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-center text-xs text-muted">
                        {samplesUnavailable
                          ? "Source-backed samples are temporarily unavailable."
                          : "No real PWP records have been indexed yet."}
                      </p>
                    )}
                  </>
                ) : null}
              </>
            ) : (
              <div aria-live="polite">
                {result.status === "NOT_FOUND" ? (
                  <div className="result-heading">
                    <span className="verdict-badge verdict-badge--unavailable verdict-badge--large">
                      <StatusDot tone="amber" />
                      🔍 Not Found
                    </span>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={verifyAnother}
                    >
                      Try another ID
                    </button>
                  </div>
                ) : (
                <div className="result-heading">
                  <VerdictBadge verdict={result.status} size="large" />
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={verifyAnother}
                  >
                    Verify another
                  </button>
                </div>
                )}

                {result.status === "NOT_FOUND" ? (
                  <>
                    <p className="result-reason mt-4">
                      This certificate ID isn&apos;t in our records yet.
                    </p>
                    <p className="mt-3 text-sm text-secondary">
                      It may be a valid certificate that hasn&apos;t been indexed,
                      or the ID may have a typo. Double-check and try again.
                    </p>
                  </>
                ) : (
                <dl className="result-details mt-5">
                  <div>
                    <dt>Certificate ID</dt>
                    <dd className="font-mono">{certId}</dd>
                  </div>
                  {typeof result.data?.piboName === "string" ? (
                    <div>
                      <dt>Company</dt>
                      <dd>{result.data.piboName}</dd>
                    </div>
                  ) : null}
                  {typeof result.data?.recycledContent === "string" ||
                  typeof result.data?.recycledContent === "number" ? (
                    <div>
                      <dt>Recycled content</dt>
                      <dd>{String(result.data.recycledContent)}</dd>
                    </div>
                  ) : null}
                  {typeof result.data?.dataSource === "string" ? (
                    <div>
                      <dt>Sample source</dt>
                      <dd>
                        Sample data: {result.data.dataSource}
                        {typeof result.data.lastVerified === "string"
                          ? ` — ${result.data.lastVerified}`
                          : ""}
                      </dd>
                    </div>
                  ) : null}
                  {typeof result.data?.unitName === "string" ? (
                    <>
                      <div>
                        <dt>Unit/Processor Name</dt>
                        <dd>{result.data.unitName}</dd>
                      </div>
                      <div>
                        <dt>Address</dt>
                        <dd>
                          {typeof result.data.address === "string"
                            ? result.data.address
                            : "Not listed"}
                        </dd>
                      </div>
                      {typeof result.data.stateCode === "string" ? (
                        <div>
                          <dt>State</dt>
                          <dd>{result.data.stateCode}</dd>
                        </div>
                      ) : null}
                      <div>
                        <dt>Registration Type</dt>
                        <dd>
                          {typeof result.data.registrationType === "string"
                            ? result.data.registrationType
                            : "Not listed"}
                        </dd>
                      </div>
                      {typeof result.data.sourceUrl === "string" ? (
                        <div>
                          <dt>Source</dt>
                          <dd>
                            {/^https?:\/\//i.test(result.data.sourceUrl) ? (
                              <a
                                href={result.data.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {result.data.sourceUrl}
                              </a>
                            ) : (
                              result.data.sourceUrl
                            )}
                          </dd>
                        </div>
                      ) : null}
                      {typeof result.data.sourceName === "string" ? (
                        <div>
                          <dt>Source Name</dt>
                          <dd>{formatSourceName(result.data.sourceName)}</dd>
                        </div>
                      ) : null}
                      {typeof result.data.fetchedAt === "string" ? (
                        <div>
                          <dt>Fetched</dt>
                          <dd>{formatFetchedDate(result.data.fetchedAt)}</dd>
                        </div>
                      ) : null}
                      {ENRICHED_DETAIL_FIELDS.map(([key, label]) => (
                        <div key={key}>
                          <dt>{label}</dt>
                          <dd>
                            {getDataString(result, key) ?? "⏳ Pending"}
                          </dd>
                        </div>
                      ))}
                      <div>
                        <dt>Last verified</dt>
                        <dd>
                          {typeof result.data.lastEnrichedAt === "string"
                            ? formatLastVerifiedDate(
                                result.data.lastEnrichedAt,
                              )
                            : "Not yet enriched"}
                          {result.stale ? " (stale)" : ""}
                        </dd>
                      </div>
                    </>
                  ) : null}
                </dl>
                )}

                {typeof result.data?.unitName === "string" ? (
                  <>
                    {ENRICHED_DETAIL_FIELDS.every(
                      ([key]) => getDataString(result, key) === null,
                    ) ? (
                      <p className="mt-4 text-sm text-secondary">
                        Source-verified. Full details pending enrichment.
                      </p>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--secondary mt-4"
                      onClick={() => void handleRefresh()}
                      disabled={isRefreshing}
                    >
                      {isRefreshing ? "Refreshing…" : "Refresh"}
                    </button>
                  </>
                ) : null}
                {result.notes?.map((note) => (
                  <p key={note} className="mt-3 text-sm text-secondary">
                    {note}
                  </p>
                ))}

                {result.reason ? (
                  <p className="result-reason mt-4">{result.reason}</p>
                ) : result.status === "VERIFIED" ? (
                  <p className="result-reason mt-4">
                    The configured required checks passed. This does not
                    independently confirm physical recycling.
                  </p>
                ) : null}

                {result.checks?.length ? (
                <section className="mt-6" aria-labelledby="check-results-heading">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 id="check-results-heading" className="section-title">
                      Check results
                    </h2>
                    <span className="text-xs text-muted">
                      {result.checks.length} detailed results
                    </span>
                  </div>
                  <div className="check-grid">
                    {result.checks.map((check) => (
                      <CheckResultCard
                        key={check.check}
                        check={check.name ?? check.check}
                        status={check.status}
                        reason={check.reason}
                      />
                    ))}
                  </div>
                </section>
                ) : null}
              </div>
            )}
          </section>
        ) : (
          <section className="panel" aria-labelledby="batch-heading">
            <div className="mb-5">
              <p className="eyebrow">Batch verification</p>
              <h2 id="batch-heading" className="section-title">
                Verify a list
              </h2>
              <p className="section-description">
                Enter up to 25 IDs separated by commas or newlines, or upload a
                CSV with a <code>cert_id</code> column.
              </p>
            </div>

            <a
              href="/sample-audit-batch.csv"
              download
              className="text-blue text-sm font-semibold underline underline-offset-4"
            >
              Download sample CSV
            </a>

            <div className="mt-5 grid gap-4 md:grid-cols-[1fr_240px]">
              <div>
                <label htmlFor="batchIds" className="field-label">
                  Certificate IDs
                </label>
                <textarea
                  id="batchIds"
                  value={batchInput}
                  onChange={(event) => setBatchInput(event.target.value)}
                  rows={6}
                  placeholder={"CERT-001\nCERT-002"}
                  className="textarea"
                />
              </div>
              <div>
                <label htmlFor="csvUpload" className="field-label">
                  Upload CSV
                </label>
                <input
                  id="csvUpload"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void parseCsvFile(file);
                  }}
                  className="file-field"
                />
                <p className="mt-2 text-xs text-muted">
                  Up to 25 certificate IDs.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isBatchSubmitting}
              onClick={() => void handleBatchVerify()}
              className="btn btn--primary btn--full mt-4"
            >
              {isBatchSubmitting ? "Verifying batch…" : "Verify batch"}
            </button>

            {isBatchSubmitting ? (
              <ProgressBar />
            ) : null}

            {batchError ? (
              <p role="alert" className="alert alert--warning mt-4">
                {batchError}
              </p>
            ) : null}

            {batchRows.length > 0 ? (
              <>
                <div className="batch-summary mt-6">
                  <span className="inline-status text-green">
                    <StatusDot tone="green" />
                    {batchRows.filter((row) => row.result.status === "VERIFIED")
                      .length}{" "}
                    Verified
                  </span>
                  <span className="inline-status text-amber">
                    <StatusDot tone="amber" />
                    {
                      batchRows.filter(
                        (row) => row.result.status === "SOURCE_VERIFIED",
                      ).length
                    }{" "}
                    Source verified
                  </span>
                  <span className="inline-status text-red">
                    <StatusDot tone="red" />
                    {batchRows.filter((row) => row.result.status === "FLAGGED")
                      .length}{" "}
                    Flagged
                  </span>
                  <span className="inline-status text-red">
                    <StatusDot tone="red" />
                    {batchRows.filter((row) => row.result.status === "EXPIRED")
                      .length}{" "}
                    Expired
                  </span>
                  <span className="inline-status text-red">
                    <StatusDot tone="red" />
                    {batchRows.filter((row) => row.result.status === "REVOKED")
                      .length}{" "}
                    Revoked
                  </span>
                  <span className="inline-status text-amber">
                    <StatusDot tone="amber" />
                    {batchRows.filter((row) => row.result.status === "NOT_FOUND")
                      .length}{" "}
                    Not found
                  </span>
                  <span className="inline-status text-amber">
                    <StatusDot tone="amber" />
                    {
                      batchRows.filter(
                        (row) => row.result.status === "UNAVAILABLE",
                      ).length
                    }{" "}
                    Unavailable
                  </span>
                  <span className="text-secondary">
                    {batchRows.length} total
                  </span>
                </div>

                <div className="batch-actions mt-4">
                  <button
                    type="button"
                    onClick={downloadAuditJson}
                    className="btn btn--secondary"
                  >
                    Download audit JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn btn--secondary"
                  >
                    Print report
                  </button>
                </div>

                <div className="table-scroll mt-5">
                  <table className="data-table batch-table">
                    <thead>
                      <tr>
                        <th scope="col">Certificate ID</th>
                        <th scope="col">Unit/Processor Name</th>
                        <th scope="col">CTO</th>
                        <th scope="col">GSTIN</th>
                        <th scope="col">Capacity (MT)</th>
                        <th scope="col">Validity</th>
                        <th scope="col">Last verified</th>
                        <th scope="col">Verdict</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batchRows.map((row) => (
                        <tr key={row.certId}>
                          <td className="data-table__primary">{row.certId}</td>
                          <td>{getProcessorName(row)}</td>
                          <td>{getCto(row)}</td>
                          <td>{getEnrichedValue(row, "maskedGstin")}</td>
                          <td>
                            {getEnrichedValue(row, "registeredCapacityMt")}
                          </td>
                          <td>{getValidity(row)}</td>
                          <td>{getLastVerified(row)}</td>
                          <td>
                            <VerdictBadge verdict={row.result.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
          </section>
        )}
      </div>

      {batchRows.length > 0 ? (
        <section className="print-dossier" aria-label="Verification dossier">
          <h1>Verification Dossier</h1>
          <p>Generated: {batchTimestamp ?? new Date().toISOString()}</p>
          <p>Methodology: EPR Certificate Verification Methodology v1.0</p>
          <table>
            <thead>
              <tr>
                <th>Certificate ID</th>
                <th>Processor</th>
                <th>Verdict</th>
                <th>Verification Hash (SHA-256)</th>
              </tr>
            </thead>
            <tbody>
              {batchRows.map((row) => (
                <tr key={row.certId}>
                  <td>{row.certId}</td>
                  <td>{getProcessorName(row)}</td>
                  <td>
                    {row.result.status}
                    {row.result.reason ? ` — ${row.result.reason}` : ""}
                  </td>
                  <td>{row.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </main>
  );
}
