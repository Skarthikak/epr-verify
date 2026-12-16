import { loadEnvConfig } from "@next/env";
import { setDefaultResultOrder } from "node:dns";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

type JsonRecord = Record<string, unknown>;

export type EnrichmentRecord = {
  unitName: string;
  stateCode: string;
  ctoName: string | null;
  ctoExpiry: string | null;
  gstin: string | null;
  registeredCapacityMt: number | null;
  issuedLast12MonthsMt: number | null;
  validFrom: string | null;
  validUntil: string | null;
  eprCategory: string | null;
};

const OPTIONAL_TEXT_FIELDS = [
  "cto_name",
  "gstin",
  "epr_category",
] as const;
const OPTIONAL_DATE_FIELDS = [
  "cto_expiry",
  "valid_from",
  "valid_until",
] as const;
const OPTIONAL_NUMBER_FIELDS = [
  "registered_capacity_mt",
  "issued_last_12_months_mt",
] as const;
const ALLOWED_FIELDS = new Set<string>([
  "unit_name",
  "state_code",
  ...OPTIONAL_TEXT_FIELDS,
  ...OPTIONAL_DATE_FIELDS,
  ...OPTIONAL_NUMBER_FIELDS,
]);

function parseCsv(text: string): JsonRecord[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && text[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("CSV contains an unterminated quoted field.");
  row.push(field);
  if (row.some((value) => value.length > 0)) rows.push(row);
  if (rows.length === 0) throw new Error("CSV file is empty.");

  const headers = rows[0].map((header, index) =>
    (index === 0 ? header.replace(/^\uFEFF/, "") : header)
      .trim()
      .toLowerCase(),
  );
  if (new Set(headers).size !== headers.length) {
    throw new Error("CSV contains duplicate column names.");
  }
  validateHeaders(headers);
  if (rows.length === 1) throw new Error("CSV contains no import records.");

  return rows.slice(1).map((values, rowIndex) => {
    if (values.length > headers.length) {
      throw new Error(`CSV row ${rowIndex + 2} has more values than headers.`);
    }
    return Object.fromEntries(
      headers.map((header, index) => [header, values[index] ?? ""]),
    );
  });
}

function validateHeaders(headers: string[]) {
  if (new Set(headers).size !== headers.length) {
    throw new Error("Import file contains duplicate column names.");
  }
  if (!headers.includes("unit_name") || !headers.includes("state_code")) {
    throw new Error("Import file must include unit_name and state_code.");
  }
  const unsupported = headers.filter((header) => !ALLOWED_FIELDS.has(header));
  if (unsupported.length > 0) {
    throw new Error(`Unsupported import columns: ${unsupported.join(", ")}.`);
  }
}

function parseJson(text: string): JsonRecord[] {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new Error("JSON import must be an array of records.");
  }
  const records = parsed.map((value, index) => {
    if (
      typeof value !== "object" ||
      value === null ||
      Array.isArray(value)
    ) {
      throw new Error(`JSON row ${index + 1} must be an object.`);
    }
    const entries = Object.entries(value);
    const headers = entries.map(([header]) => header.toLowerCase());
    validateHeaders(headers);
    return Object.fromEntries(
      entries.map(([header, cell]) => [header.toLowerCase(), cell]),
    );
  });
  if (records.length === 0) throw new Error("JSON file contains no records.");
  return records;
}

function optionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new Error(`${field} must be a string.`);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function optionalDate(value: unknown, field: string): string | null {
  const date = optionalText(value, field);
  if (date === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`${field} must use YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error(`${field} is not a valid date.`);
  }
  return date;
}

function optionalNumber(value: unknown, field: string): number | null {
  const raw = typeof value === "string" ? value.trim() : value;
  if (raw === undefined || raw === null || raw === "") return null;
  const parsed =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw)
        : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${field} must be a non-negative number.`);
  }
  if (field === "registered_capacity_mt" && parsed === 0) {
    throw new Error("registered_capacity_mt must be greater than zero.");
  }
  return parsed;
}

function parseRecord(record: JsonRecord, index: number): EnrichmentRecord {
  const unitName = optionalText(record.unit_name, "unit_name");
  const stateCode = optionalText(record.state_code, "state_code");
  if (!unitName || !stateCode) {
    throw new Error(`Import row ${index} requires unit_name and state_code.`);
  }
  const gstin = optionalText(record.gstin, "gstin");
  if (gstin !== null && !/^[A-Z0-9]{15}$/i.test(gstin)) {
    throw new Error(`Import row ${index} has an invalid GSTIN.`);
  }
  const ctoName = optionalText(record.cto_name, "cto_name");
  const ctoExpiry = optionalDate(record.cto_expiry, "cto_expiry");
  const registeredCapacityMt = optionalNumber(
    record.registered_capacity_mt,
    "registered_capacity_mt",
  );
  const issuedLast12MonthsMt = optionalNumber(
    record.issued_last_12_months_mt,
    "issued_last_12_months_mt",
  );
  const validFrom = optionalDate(record.valid_from, "valid_from");
  const validUntil = optionalDate(record.valid_until, "valid_until");
  const eprCategory = optionalText(record.epr_category, "epr_category");
  if (
    [
      ctoName,
      ctoExpiry,
      gstin,
      registeredCapacityMt,
      issuedLast12MonthsMt,
      validFrom,
      validUntil,
      eprCategory,
    ].every((value) => value === null)
  ) {
    throw new Error(`Import row ${index} has no enrichment values.`);
  }

  return {
    unitName,
    stateCode,
    ctoName,
    ctoExpiry,
    gstin,
    registeredCapacityMt,
    issuedLast12MonthsMt,
    validFrom,
    validUntil,
    eprCategory,
  };
}

export function parseEnrichmentRecords(
  contents: string,
  fileExtension: ".csv" | ".json",
): EnrichmentRecord[] {
  const importedRows =
    fileExtension === ".csv" ? parseCsv(contents) : parseJson(contents);
  const rowOffset = fileExtension === ".csv" ? 2 : 1;
  return importedRows.map((record, index) =>
    parseRecord(record, index + rowOffset),
  );
}

function parseArguments(args: string[]) {
  let file: string | undefined;
  let dryRun = false;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--file") {
      file = args[index + 1];
      index += 1;
    } else if (args[index] === "--dry-run") {
      dryRun = true;
    } else {
      throw new Error(`Unknown argument: ${args[index]}`);
    }
  }
  if (!file) throw new Error("Usage: npm run enrich -- --file <path> [--dry-run]");
  return { file: resolve(file), dryRun };
}

async function main() {
  loadEnvConfig(process.cwd());
  setDefaultResultOrder("ipv4first");

  const { file, dryRun } = parseArguments(process.argv.slice(2));
  const fileExtension = extname(file).toLowerCase();
  if (fileExtension !== ".csv" && fileExtension !== ".json") {
    throw new Error("Import file must have a .csv or .json extension.");
  }
  const contents = await readFile(file, "utf8");
  const records = parseEnrichmentRecords(contents, fileExtension);

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required for manual enrichment.");
  }

  const db = postgres(connectionString, {
    max: 1,
    connect_timeout: 10,
    prepare: false,
    ssl: process.env.DATABASE_SSL === "true" ? "require" : false,
  });

  try {
    let updatedCount = 0;
    let unmatchedCount = 0;
    for (const [index, record] of records.entries()) {
      const matches = dryRun
        ? await db`
            select id
            from public.real_pwp_records
            where lower(btrim(unit_name)) = lower(btrim(${record.unitName}))
              and upper(btrim(state_code)) = upper(btrim(${record.stateCode}))
          `
        : await db`
            update public.real_pwp_records
            set
              cto_name = coalesce(${record.ctoName}, cto_name),
              cto_expiry = coalesce(${record.ctoExpiry}, cto_expiry),
              gstin = coalesce(${record.gstin}, gstin),
              registered_capacity_mt = coalesce(${record.registeredCapacityMt}, registered_capacity_mt),
              issued_last_12_months_mt = coalesce(${record.issuedLast12MonthsMt}, issued_last_12_months_mt),
              valid_from = coalesce(${record.validFrom}, valid_from),
              valid_until = coalesce(${record.validUntil}, valid_until),
              epr_category = coalesce(${record.eprCategory}, epr_category),
              last_enriched_at = now()
            where lower(btrim(unit_name)) = lower(btrim(${record.unitName}))
              and upper(btrim(state_code)) = upper(btrim(${record.stateCode}))
            returning id
          `;

      const matched = matches.length > 0;
      if (matched) updatedCount += matches.length;
      else unmatchedCount += 1;

      const ctoProvided = record.ctoName !== null || record.ctoExpiry !== null;
      const gstinProvided = record.gstin !== null;
      const capacityProvided = record.registeredCapacityMt !== null;
      const mark = (provided: boolean) => (provided ? "✓" : "✗ (not in file)");
      console.log(
        `[${index + 1}/${records.length}] ${record.unitName} → ` +
          `cto=${mark(ctoProvided)} gstin=${mark(gstinProvided)} ` +
          `capacity=${mark(capacityProvided)}` +
          `${matched ? "" : " (no matching record)"}` +
          `${dryRun ? " (dry-run)" : ""}`,
      );
    }
    console.log(
      `${dryRun ? "Dry run" : "Import"} complete: ${updatedCount} rows matched; ${unmatchedCount} imports had no matching record.`,
    );
  } finally {
    await db.end();
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error: unknown) => {
    const errorType = error instanceof Error ? error.name : "UnknownError";
    const message =
      error instanceof Error ? error.message : "Unexpected failure.";
    console.error(`Manual enrichment failed (${errorType}): ${message}`);
    process.exitCode = 1;
  });
}
