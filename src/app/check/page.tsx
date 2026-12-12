"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";

const verificationResultSchema = z.object({
  status: z.enum(["VERIFIED", "FLAGGED", "UNAVAILABLE"]),
  reason: z.string().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
});

type VerificationResult = z.infer<typeof verificationResultSchema>;

type BatchRow = {
  certId: string;
  result: VerificationResult;
  hash: string;
};

export default function CheckPage() {
  const [activeTab, setActiveTab] = useState<"single" | "batch">("single");
  const [certId, setCertId] = useState("");
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [batchInput, setBatchInput] = useState("");
  const [batchRows, setBatchRows] = useState<BatchRow[]>([]);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [isBatchSubmitting, setIsBatchSubmitting] = useState(false);
  const [batchTimestamp, setBatchTimestamp] = useState<string | null>(null);

  const sampleCertificates = [
    ["UltraTech Ariyalur (50,000 TPA)", "CPCB-PUB-TN-50000"],
    ["J.H.A Industries Tirunelveli", "CPCB-PUB-TN-1313"],
    ["K.K. Plastic (1,200 TPA Cap)", "CPCB-PUB-TN-556"],
    ["Shakti Plastic (2024 MPCB Case)", "CPCB-PUB-MH-665"],
  ] as const;

  function fillSampleCertificate(certId: string) {
    setCertId(certId);
    setResult(null);
    setError(null);
  }

  function parseCertificateIds(value: string): string[] {
    const candidates = value
      .split(/[\n,]/)
      .map((entry) => entry.trim())
      .filter(Boolean);
    return [...new Set(candidates)].slice(0, 25);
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
    result: VerificationResult,
    key: "pwpName" | "ctoExpiry" | "pwpGstin" | "issuedQuantity" | "registeredCapacity",
  ): string | null {
    const recordKey = {
      pwpName: "pwpName",
      ctoExpiry: "ctoExpiry",
      pwpGstin: "gstStatus",
      issuedQuantity: "issuedLast12MonthsMT",
      registeredCapacity: "registeredCapacityMT",
    }[key];
    const value = result.data?.[key] ?? result.data?.[recordKey];
    return typeof value === "string" || typeof value === "number"
      ? String(value)
      : null;
  }

  function getProcessorName(row: BatchRow): string {
    return getDataString(row.result, "pwpName") ?? "Unavailable";
  }

  function getCtoStatus(row: BatchRow): string {
    if (row.result.reason === "CTO_EXPIRED") return "Expired";
    const expiry = getDataString(row.result, "ctoExpiry");
    if (expiry) {
      return /^\d{4}-\d{2}-\d{2}$/.test(expiry) &&
        expiry >= new Date().toISOString().slice(0, 10)
        ? "Active"
        : "Expired";
    }
    return row.result.status === "VERIFIED" ? "Active" : "Unavailable";
  }

  function getGstStatus(row: BatchRow): string {
    if (row.result.reason?.includes("GSTIN")) return "Inactive";
    return getDataString(row.result, "pwpGstin")
      ? "Active"
      : row.result.status === "VERIFIED"
        ? "Active"
        : "Unavailable";
  }

  function getCapacityStatus(row: BatchRow): string {
    if (row.result.reason === "CAPACITY_EXCEEDED") return "Exceeded";
    const issued = Number(getDataString(row.result, "issuedQuantity"));
    const capacity = Number(getDataString(row.result, "registeredCapacity"));
    if (Number.isFinite(issued) && Number.isFinite(capacity)) {
      return issued <= capacity ? "Within" : "Exceeded";
    }
    return row.result.status === "VERIFIED" ? "Within" : "Unavailable";
  }

  async function handleBatchVerify() {
    const certificateIds = parseCertificateIds(batchInput);
    setBatchError(null);
    setBatchRows([]);
    setBatchTimestamp(null);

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
        const parsed = response.ok
          ? verificationResultSchema.safeParse(payload)
          : null;
        const verifiedResult: VerificationResult = parsed?.success
          ? parsed.data
          : {
              status: "FLAGGED",
              reason: "Verification request failed.",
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
        verified: batchRows.filter((row) => row.result.status === "VERIFIED").length,
        flagged: batchRows.filter((row) => row.result.status === "FLAGGED").length,
        unavailable: batchRows.filter((row) => row.result.status === "UNAVAILABLE").length,
        total: batchRows.length,
        totalTonnage: batchRows.reduce((sum, row) => {
          const quantity = Number(getDataString(row.result, "issuedQuantity"));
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
    <main className="app-shell min-h-screen px-4 py-12 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <nav
          aria-label="Verification modes"
          className="mx-auto mb-4 flex max-w-md rounded-xl border border-slate-200 bg-white p-1"
        >
          <button
            type="button"
            onClick={() => setActiveTab("single")}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === "single"
                ? "bg-emerald-800 text-white"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Single Certificate
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("batch")}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold ${
              activeTab === "batch"
                ? "bg-emerald-800 text-white"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Batch Verify
          </button>
        </nav>

        {activeTab === "single" ? (
        <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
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

          <div
            aria-label="Sample certificate IDs"
            className="mt-3 flex flex-wrap gap-2"
          >
            {sampleCertificates.map(([label, sampleId]) => (
              <button
                key={sampleId}
                type="button"
                onClick={() => fillSampleCertificate(sampleId)}
                className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:border-emerald-400 hover:bg-emerald-100"
              >
                {label}
              </button>
            ))}
          </div>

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
                  : result.status === "FLAGGED"
                    ? "border-red-300 bg-red-50"
                    : "border-amber-300 bg-amber-50"
              }`}
            >
              <p
                className={`font-semibold ${
                  result.status === "VERIFIED"
                    ? "text-emerald-800"
                    : result.status === "FLAGGED"
                      ? "text-red-800"
                      : "text-amber-800"
                }`}
              >
                {result.status}
              </p>
              {result.status !== "VERIFIED" && (
                <p className="mt-1 text-sm leading-6 text-slate-900">
                  {result.reason ?? "No reason provided."}
                </p>
              )}
            </section>
          )}
        </section>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">
              Batch Verification
            </p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
              Batch Verify (CSV / Paste List)
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Paste up to 25 IDs separated by commas or newlines, or upload a CSV
              with a <code>cert_id</code> column.
            </p>
            <a
              href="/sample-audit-batch.csv"
              download
              className="mt-3 inline-block text-sm font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
            >
              Download Fact-Checked CPCB Batch (.csv)
            </a>

            <div className="mt-6 grid gap-4 md:grid-cols-[1fr_220px]">
              <div>
                <label
                  htmlFor="batchIds"
                  className="block text-sm font-medium text-slate-900"
                >
                  Certificate IDs
                </label>
                <textarea
                  id="batchIds"
                  value={batchInput}
                  onChange={(event) => setBatchInput(event.target.value)}
                  rows={7}
                  placeholder={"CPCB-EPR-2026-VALID01\nCPCB-EPR-2026-FAKE02"}
                  className="mt-2 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-950 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                />
              </div>
              <div>
                <label
                  htmlFor="csvUpload"
                  className="block text-sm font-medium text-slate-900"
                >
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
                  className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm file:mr-3 file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-800"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isBatchSubmitting}
              onClick={() => void handleBatchVerify()}
              className="mt-4 flex min-h-12 w-full items-center justify-center rounded-lg bg-emerald-800 px-4 font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-70"
            >
              {isBatchSubmitting
                ? `Verifying sequentially... ${batchRows.length}/${parseCertificateIds(batchInput).length}`
                : "Verify Batch"}
            </button>

            {batchError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
              >
                {batchError}
              </p>
            )}

            {batchRows.length > 0 && (
              <>
                {(() => {
                  const verified = batchRows.filter(
                    (row) => row.result.status === "VERIFIED",
                  ).length;
                  const flagged = batchRows.filter(
                    (row) => row.result.status === "FLAGGED",
                  ).length;
                  const unavailable = batchRows.filter(
                    (row) => row.result.status === "UNAVAILABLE",
                  ).length;
                  const totalTonnage = batchRows.reduce((sum, row) => {
                    const quantity = Number(
                      getDataString(row.result, "issuedQuantity"),
                    );
                    return sum + (Number.isFinite(quantity) ? quantity : 0);
                  }, 0);
                  return (
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-950">
                      <span className="text-emerald-800">{verified} Verified</span>
                      <span aria-hidden="true" className="text-slate-400">|</span>
                      <span className="text-red-800">{flagged} Flagged</span>
                      <span aria-hidden="true" className="text-slate-400">|</span>
                      <span className="text-amber-800">{unavailable} Unavailable</span>
                      <span aria-hidden="true" className="text-slate-400">|</span>
                      <span>{totalTonnage.toLocaleString()} MT Total Tonnage</span>
                      <span className="sr-only">{batchRows.length} Total</span>
                    </div>
                  );
                })()}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={downloadAuditJson}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
                  >
                    Download Audit Summary (JSON)
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                  >
                    Print PDF
                  </button>
                </div>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                        <th className="px-3 py-3">Certificate ID</th>
                        <th className="px-3 py-3">Processor Name</th>
                        <th className="px-3 py-3">CTO Status</th>
                        <th className="px-3 py-3">GST Status</th>
                        <th className="px-3 py-3">Capacity Check</th>
                        <th className="px-3 py-3">Verdict</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batchRows.map((row) => (
                        <tr key={row.certId} className="border-b border-slate-100">
                          <td className="px-3 py-3 font-medium text-slate-950">
                            {row.certId}
                          </td>
                          <td className="px-3 py-3">{getProcessorName(row)}</td>
                          <td className="px-3 py-3">{getCtoStatus(row)}</td>
                          <td className="px-3 py-3">{getGstStatus(row)}</td>
                          <td className="px-3 py-3">{getCapacityStatus(row)}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                                row.result.status === "VERIFIED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : row.result.status === "FLAGGED"
                                    ? "bg-red-100 text-red-800"
                                    : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {row.result.status}
                            </span>
                            {row.result.reason && (
                              <span className="ml-2 text-xs text-slate-700">
                                {row.result.reason}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}
      </div>

      {batchRows.length > 0 && (
        <section className="print-dossier">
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
                  <td>{row.result.status}{row.result.reason ? ` — ${row.result.reason}` : ""}</td>
                  <td>{row.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <style jsx global>{`
        .print-dossier {
          display: none;
        }
        @media print {
          @page {
            size: A4 landscape;
            margin: 12mm;
          }
          .app-shell {
            display: none !important;
          }
          .print-dossier {
            display: block;
            color: #0f172a;
            font-family: Arial, sans-serif;
          }
          .print-dossier h1 {
            font-size: 22px;
            margin: 0 0 8px;
          }
          .print-dossier p {
            font-size: 12px;
            margin: 3px 0;
          }
          .print-dossier table {
            width: 100%;
            margin-top: 16px;
            border-collapse: collapse;
            font-size: 10px;
          }
          .print-dossier th,
          .print-dossier td {
            border: 1px solid #94a3b8;
            padding: 6px;
            text-align: left;
            vertical-align: top;
            word-break: break-word;
          }
        }
      `}</style>
    </main>
  );
}
