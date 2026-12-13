import { loadEnvConfig } from "@next/env";
import postgres from "postgres";
import { z } from "zod";
import { parseCpcbPwpPdf } from "../src/lib/adapters/cpcb/public-pwp-list";
import {
  factCheckPwpRecord,
  stateCodeForName,
} from "../src/lib/data/real-pwp-fact-check";
import { lookupGstinLive } from "../src/lib/adapters/gstn/real";

const CPCB_PWP_PDF_URL =
  "https://eprplastic.cpcb.gov.in/plastic/downloads/notice_pwp_registration.pdf";
const MPCB_DASHBOARD_URL =
  "https://manage.ecmpcb.in/public/dashboard/dist/index.html";
const MPCB_SERVICES_URL = "https://manage.ecmpcb.in/services";
const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024;
const isDryRun = process.argv.includes("--dry-run");

const mpcbSummarySchema = z.object({
  status: z.literal(1),
  data: z.object({
    number_of_services: z.number().int().nonnegative(),
    total_applications_received: z.number().int().nonnegative(),
    total_applications_disposed: z.number().int().nonnegative(),
    compliance_percentage: z.number().finite(),
  }),
});

const mpcbServicesSchema = z.object({
  status: z.literal(1),
  data: z.array(
    z.object({
      service_name: z.string().trim().min(1),
      total_applications_received: z.number().int().nonnegative(),
      total_applications_disposed: z.number().int().nonnegative(),
      compliance: z.number().finite(),
    }),
  ),
});

type ScrapedPwpRecord = {
  unitName: string;
  address: string | null;
  state: string;
  registrationType: string | null;
  gstin: string | null;
};

type SourceSummary = {
  category: string;
  totalReceived: number;
  totalDisposed: number;
  compliancePct: number;
};

async function fetchWithTimeout(
  url: string,
  accept: string,
  maxBytes?: number,
): Promise<Response> {
  const response = await fetch(url, {
    headers: { Accept: accept },
    redirect: "error",
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) {
    throw new Error(`Public source returned HTTP ${response.status}: ${url}`);
  }
  if (maxBytes !== undefined) {
    const declaredSize = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      throw new Error(`Public PDF exceeds the ${maxBytes}-byte limit.`);
    }
    const data = new Uint8Array(await response.arrayBuffer());
    if (data.byteLength > maxBytes) {
      throw new Error(`Public PDF exceeds the ${maxBytes}-byte limit.`);
    }
    return new Response(data, { headers: response.headers });
  }
  return response;
}

async function fetchCpcbRecords(): Promise<ScrapedPwpRecord[]> {
  const response = await fetchWithTimeout(
    CPCB_PWP_PDF_URL,
    "application/pdf",
    MAX_PDF_SIZE_BYTES,
  );
  const bytes = new Uint8Array(await response.arrayBuffer());
  try {
    const parsed = await parseCpcbPwpPdf(bytes);
    return parsed.map((record) => ({
      unitName: record.unit_name,
      address: record.address,
      state: record.state,
      registrationType: null,
      gstin: null,
    }));
  } catch (error) {
    const { getDocument } = await import(
      "pdfjs-dist/legacy/build/pdf.mjs"
    );
    const task = getDocument({ data: bytes, verbosity: 0 });
    const pdf = await task.promise;
    let textItemCount = 0;
    try {
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        textItemCount += content.items.length;
      }
    } finally {
      await task.destroy();
    }
    if (textItemCount === 0) {
      console.error("SCANNED — cannot parse CPCB PDF; skipping CPCB records.");
      return [];
    }
    throw error;
  }
}

async function fetchMpcbSummaries(): Promise<SourceSummary[]> {
  const [summaryResponse, servicesResponse] = await Promise.all([
    fetchWithTimeout(
      `${MPCB_SERVICES_URL}/get_services_stat`,
      "application/json",
    ),
    fetchWithTimeout(
      `${MPCB_SERVICES_URL}/get_services_bifurcation`,
      "application/json",
    ),
  ]);
  const summary = mpcbSummarySchema.safeParse(await summaryResponse.json());
  if (!summary.success) {
    throw new Error("MPCB summary response failed schema validation.");
  }
  const services = mpcbServicesSchema.safeParse(await servicesResponse.json());
  if (!services.success || services.data.data.length === 0) {
    throw new Error("MPCB service response failed schema validation.");
  }

  console.log(
    `MPCB dashboard: ${summary.data.data.number_of_services} services; ` +
      `${summary.data.data.total_applications_received} received, ` +
      `${summary.data.data.total_applications_disposed} disposed, ` +
      `${summary.data.data.compliance_percentage}% overall compliance.`,
  );
  return services.data.data.map((row) => ({
    category: row.service_name,
    totalReceived: row.total_applications_received,
    totalDisposed: row.total_applications_disposed,
    compliancePct: row.compliance,
  }));
}

function identityKey(unitName: string, stateCode: string) {
  return `${unitName.trim().toLocaleLowerCase("en-IN")}\u0000${stateCode}`;
}

async function factCheckRecord(record: ScrapedPwpRecord, duplicate: boolean) {
  const checked = factCheckPwpRecord({
    unitName: record.unitName,
    address: record.address,
    state: record.state,
    gstin: record.gstin,
    duplicate,
  });

  if (!record.gstin || checked.status === "discrepancy") return checked;

  try {
    const gstin = await lookupGstinLive(record.gstin);
    return factCheckPwpRecord({
      unitName: record.unitName,
      address: record.address,
      state: record.state,
      gstin: record.gstin,
      gstStatus: gstin.result.status,
      duplicate,
    });
  } catch (error) {
    return {
      ...checked,
      status: "unverifiable" as const,
      notes: `GSTN cross-reference unavailable: ${error instanceof Error ? error.message : "unknown provider error"}`,
    };
  }
}

async function main() {
  loadEnvConfig(process.cwd(), false);
  const [cpcbRecords, mpcbSummaries] = await Promise.all([
    fetchCpcbRecords(),
    fetchMpcbSummaries(),
  ]);
  const checkedRecords = [];
  const factCheckCounts = {
    verified: 0,
    discrepancy: 0,
    unverifiable: 0,
  };
  const seenInSource = new Set<string>();

  for (const record of cpcbRecords) {
    const factCheck = await factCheckRecord(
      record,
      Boolean(
        stateCodeForName(record.state) &&
          seenInSource.has(
            identityKey(
              record.unitName,
              stateCodeForName(record.state) ?? "XX",
            ),
          ),
      ),
    );
    const stateCode = factCheck.stateCode ?? "XX";
    const key = identityKey(record.unitName, stateCode);
    seenInSource.add(key);
    const notes = [
      factCheck.notes,
      ...(record.registrationType
        ? []
        : ["Registration type is not listed in the source PDF."]),
    ]
      .filter(Boolean)
      .join(" ");
    factCheckCounts[factCheck.status] += 1;
    checkedRecords.push({
      ...record,
      stateCode,
      factCheckStatus: factCheck.status,
      factCheckNotes: notes,
    });
  }

  if (isDryRun) {
    console.log(`Parsed ${cpcbRecords.length} CPCB PWP records.`);
    console.log(
      `MPCB dashboard returned ${mpcbSummaries.length} service summaries.`,
    );
    console.log(
      `Fact-check complete: ${factCheckCounts.verified} verified, ` +
        `${factCheckCounts.discrepancy} discrepancy, ` +
        `${factCheckCounts.unverifiable} unverifiable`,
    );
    return;
  }

  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is required. Use --dry-run to validate scraped public data without saving.",
    );
  }

  const db = postgres(process.env.DATABASE_URL, {
    max: 1,
    connect_timeout: 15,
    ssl: process.env.DATABASE_SSL === "true" ? "require" : false,
  });
  try {
    const existing = await db<{ unit_name: string; state_code: string }[]>`
      select unit_name, state_code from public.real_pwp_records
    `;
    const existingKeys = new Set(
      existing.map((row) => identityKey(row.unit_name, row.state_code)),
    );
    let cpcbInserted = 0;
    let cpcbSkipped = 0;

    for (const record of checkedRecords) {
      const key = identityKey(record.unitName, record.stateCode);
      if (existingKeys.has(key)) {
        cpcbSkipped += 1;
        continue;
      }
      await db`
        insert into public.real_pwp_records (
          unit_name, address, state_code, registration_type, source_url,
          source_name, fact_check_status, fact_check_notes
        ) values (
          ${record.unitName}, ${record.address}, ${record.stateCode},
          ${record.registrationType}, ${CPCB_PWP_PDF_URL}, 'CPCB_PWP_PDF',
          ${record.factCheckStatus}, ${record.factCheckNotes}
        )
      `;
      cpcbInserted += 1;
    }

    for (const summary of mpcbSummaries) {
      await db`
        insert into public.real_source_summaries (
          category, total_received, total_disposed, compliance_pct,
          source_url, source_name
        ) values (
          ${summary.category}, ${summary.totalReceived}, ${summary.totalDisposed},
          ${summary.compliancePct}, ${MPCB_DASHBOARD_URL}, 'MPCB_DASHBOARD'
        )
      `;
    }

    const totals = await db<{ fact_check_status: string; count: string }[]>`
      select fact_check_status, count(*)::text as count
      from public.real_pwp_records
      group by fact_check_status
    `;
    const totalsByStatus = Object.fromEntries(
      totals.map((row) => [row.fact_check_status, Number(row.count)]),
    );
    console.log(
      `Inserted ${cpcbInserted} records from CPCB_PWP_PDF. ` +
        `Skipped ${cpcbSkipped} duplicates.`,
    );
    console.log(
      `Inserted ${mpcbSummaries.length} records from MPCB_DASHBOARD. ` +
        "Skipped 0 duplicates.",
    );
    console.log(
      `Fact-check complete: ${totalsByStatus.verified ?? 0} verified, ` +
        `${totalsByStatus.discrepancy ?? 0} discrepancy, ` +
        `${totalsByStatus.unverifiable ?? 0} unverifiable`,
    );
  } finally {
    await db.end();
  }
}

main().catch((error: unknown) => {
  console.error(
    `Real data scrape failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
