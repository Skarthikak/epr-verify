export const STATE_CODES: Readonly<Record<string, string>> = {
  "andaman and nicobar islands": "AN",
  "andhra pradesh": "AP",
  "arunachal pradesh": "AR",
  assam: "AS",
  bihar: "BR",
  chandigarh: "CH",
  chhattisgarh: "CG",
  "dadra and nagar haveli": "DN",
  "daman and diu": "DD",
  delhi: "DL",
  goa: "GA",
  gujarat: "GJ",
  haryana: "HR",
  "himachal pradesh": "HP",
  "jammu and kashmir": "JK",
  jharkhand: "JH",
  karnataka: "KA",
  kerala: "KL",
  ladakh: "LA",
  lakshadweep: "LD",
  "madhya pradesh": "MP",
  maharashtra: "MH",
  manipur: "MN",
  meghalaya: "ML",
  mizoram: "MZ",
  nagaland: "NL",
  odisha: "OD",
  puducherry: "PY",
  punjab: "PB",
  rajasthan: "RJ",
  sikkim: "SK",
  "tamil nadu": "TN",
  telangana: "TS",
  tripura: "TR",
  "uttar pradesh": "UP",
  uttarakhand: "UK",
  "west bengal": "WB",
};

const stateAliases: Readonly<Record<string, string>> = {
  "daman & diu": "DD",
  orissa: "OD",
  "jammu & kashmir": "JK",
  "andaman & nicobar islands": "AN",
  "dadra & nagar haveli": "DN",
};

const ADDRESS_LOCALITY_MARKERS =
  /\b(?:village|vill\.?|town|city|district|dist\.?|taluka|tal\.?|tehsil|teh\.?|p\.?\s*o\.?|post office|industrial estate|industrial area|nagar|bengaluru|bangalore|chennai|ahmedabad|guwahati|chiplun|barrackpore|naihati)\b/i;
const NAME_HEADER_PATTERN =
  /^(?:unit(?:\s+name)?|name|address|state|state\/ut|s\.?\s*no\.?|serial(?:\s+number)?|page\s*\d+|\d+)$/i;

export type FactCheckStatus = "verified" | "discrepancy" | "unverifiable";

export type PwpFactCheckInput = {
  unitName: string;
  address: string | null;
  state: string;
  gstin?: string | null;
  gstStatus?: string | null;
  duplicate?: boolean;
};

export type PwpFactCheckResult = {
  stateCode: string | null;
  status: FactCheckStatus;
  notes: string;
};

export function stateCodeForName(state: string): string | null {
  const normalized = state.trim().toLowerCase().replace(/\s+/g, " ");
  return stateAliases[normalized] ?? STATE_CODES[normalized] ?? null;
}

export function isIndianStateCode(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  return (
    Object.values(STATE_CODES).includes(normalized) ||
    Object.values(stateAliases).includes(normalized)
  );
}

export function factCheckPwpRecord(
  input: PwpFactCheckInput,
): PwpFactCheckResult {
  const issues: string[] = [];
  const name = input.unitName.trim();
  if (
    name.length <= 3 ||
    name.split(/\s+/).filter(Boolean).length < 2 ||
    NAME_HEADER_PATTERN.test(name)
  ) {
    issues.push("Unit name is empty, too short, a header, or not a business name.");
  }

  const stateCode = stateCodeForName(input.state);
  if (!stateCode) issues.push(`Unrecognized state/UT: ${input.state}.`);

  const address = input.address?.trim() ?? "";
  if (address.length < 10) {
    issues.push("Address is missing or shorter than 10 characters.");
  } else {
    if (!ADDRESS_LOCALITY_MARKERS.test(address)) {
      issues.push("Address does not contain a recognizable locality/city marker.");
    }
    if (!/(?:\b\d{6}\b|\bN\.?\s*A\.?\b)/i.test(address)) {
      issues.push("Address has no six-digit PIN or N.A. marker.");
    }
  }

  if (input.duplicate) issues.push("Duplicate unit name and state in the source.");

  if (issues.length) {
    return {
      stateCode,
      status: "discrepancy",
      notes: issues.join(" "),
    };
  }

  if (!input.gstin) {
    return {
      stateCode,
      status: "unverifiable",
      notes: "No GSTIN in source; GSTN status could not be cross-referenced.",
    };
  }

  const gstStatus = input.gstStatus?.trim().toLowerCase();
  if (gstStatus === "active") {
    return { stateCode, status: "verified", notes: "GSTIN status is Active." };
  }
  if (gstStatus === "cancelled" || gstStatus === "canceled") {
    return { stateCode, status: "discrepancy", notes: "GSTIN cancelled." };
  }
  return {
    stateCode,
    status: "unverifiable",
    notes: "GSTIN status could not be confirmed.",
  };
}
