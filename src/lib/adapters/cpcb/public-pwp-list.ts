import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { z } from "zod";

const CPCB_PWP_PDF_URL =
  "https://eprplastic.cpcb.gov.in/plastic/downloads/notice_pwp_registration.pdf";
const PWP_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1_000;
const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024;

const publicPwpSchema = z.object({
  serial_number: z.number().int().positive(),
  unit_name: z.string().trim().min(1).max(300),
  address: z.string().trim().max(1_000).nullable(),
  state: z.string().trim().min(2).max(100),
});

export type PublicPwp = z.infer<typeof publicPwpSchema>;

export interface PdfTextFragment {
  text: string;
  x: number;
  y: number;
  width: number;
}

interface PdfTextItemLike {
  str: string;
  transform: number[];
  width: number;
}

interface PwpCache {
  expiresAt: number;
  records: readonly PublicPwp[];
}

let cache: PwpCache | undefined;
let inFlight: Promise<readonly PublicPwp[]> | undefined;

function isPdfTextItem(item: unknown): item is PdfTextItemLike {
  if (typeof item !== "object" || item === null || !("str" in item)) {
    return false;
  }
  if (
    typeof item.str !== "string" ||
    !("transform" in item) ||
    !Array.isArray(item.transform) ||
    item.transform.length < 6 ||
    typeof item.transform[4] !== "number" ||
    typeof item.transform[5] !== "number" ||
    !("width" in item) ||
    typeof item.width !== "number"
  ) {
    return false;
  }
  return true;
}

function joinColumnText(fragments: readonly PdfTextFragment[]): string {
  const sorted = fragments
    .filter((fragment) => fragment.text.trim())
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: { y: number; fragments: PdfTextFragment[] }[] = [];

  for (const fragment of sorted) {
    const line = lines.at(-1);
    if (!line || Math.abs(line.y - fragment.y) > 1.5) {
      lines.push({ y: fragment.y, fragments: [fragment] });
    } else {
      line.fragments.push(fragment);
    }
  }

  return lines
    .map(({ fragments: lineFragments }) => {
      let text = "";
      let previousEnd = Number.NEGATIVE_INFINITY;

      for (const fragment of lineFragments) {
        const part = fragment.text.trim();
        if (!part) continue;
        if (text && fragment.x - previousEnd > 1.5) text += " ";
        text += part;
        previousEnd = fragment.x + fragment.width;
      }

      return text;
    })
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseCpcbPwpPage(
  fragments: readonly PdfTextFragment[],
  pageNumber: number,
): PublicPwp[] {
  const tableFragments = fragments.filter(
    ({ y, text }) => y > 40 && y < 760 && text.trim(),
  );
  const rowMarkers = tableFragments
    .filter(
      ({ x, text }) =>
        x >= 70 && x < 115 && /^\d+$/.test(text.trim()),
    )
    .sort((a, b) => b.y - a.y);

  return rowMarkers.map((marker, index) => {
    const nextMarker = rowMarkers[index + 1];
    const rowFragments = tableFragments.filter(
      (fragment) =>
        fragment.y <= marker.y + 1 &&
        (!nextMarker || fragment.y > nextMarker.y + 1),
    );
    const unitName = joinColumnText(
      rowFragments.filter(({ x }) => x >= 115 && x < 225),
    );
    const address = joinColumnText(
      rowFragments.filter(({ x }) => x >= 225 && x < 460),
    );
    const state = joinColumnText(
      rowFragments.filter(({ x }) => x >= 460 && x < 575),
    );
    const parsed = publicPwpSchema.safeParse({
      serial_number: Number(marker.text.trim()),
      unit_name: unitName,
      address: address || null,
      state,
    });

    if (!parsed.success) {
      throw new Error(
        `Could not parse CPCB PWP row ${marker.text.trim()} on PDF page ${pageNumber}: ${parsed.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ")}`,
      );
    }
    return parsed.data;
  });
}

export async function parseCpcbPwpPdf(
  data: Uint8Array,
): Promise<PublicPwp[]> {
  if (
    data.byteLength < 5 ||
    new TextDecoder().decode(data.subarray(0, 5)) !== "%PDF-"
  ) {
    throw new Error("CPCB PWP source did not return a valid PDF.");
  }

  const loadingTask = getDocument({ data, verbosity: 0 });
  const pdf = await loadingTask.promise;
  const records: PublicPwp[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const fragments = content.items.flatMap((item) => {
        if (!isPdfTextItem(item) || !item.str.trim()) return [];
        return [
          {
            text: item.str,
            x: item.transform[4],
            y: item.transform[5],
            width: item.width,
          },
        ];
      });

      records.push(...parseCpcbPwpPage(fragments, pageNumber));
    }
  } finally {
    await loadingTask.destroy();
  }

  if (records.length === 0) {
    throw new Error("CPCB PWP PDF contained no parseable records.");
  }

  return records;
}

async function fetchPublicPwpList(): Promise<readonly PublicPwp[]> {
  let response: Response;
  try {
    response = await fetch(CPCB_PWP_PDF_URL, {
      signal: AbortSignal.timeout(30_000),
      headers: { Accept: "application/pdf" },
      next: { revalidate: PWP_CACHE_TTL_MS / 1_000 },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Network error";
    throw new Error(`CPCB PWP request failed: ${detail}`);
  }
  if (!response.ok) {
    throw new Error(
      `CPCB PWP source returned HTTP ${response.status}.`,
    );
  }

  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_PDF_SIZE_BYTES) {
    throw new Error("CPCB PWP PDF exceeds the 25 MB size limit.");
  }
  const data = new Uint8Array(await response.arrayBuffer());
  if (data.byteLength > MAX_PDF_SIZE_BYTES) {
    throw new Error("CPCB PWP PDF exceeds the 25 MB size limit.");
  }

  return parseCpcbPwpPdf(data);
}

export async function getPublicPwpList(): Promise<readonly PublicPwp[]> {
  if (cache && cache.expiresAt > Date.now()) return cache.records;
  if (inFlight) return inFlight;

  inFlight = fetchPublicPwpList()
    .then((records) => {
      cache = { records, expiresAt: Date.now() + PWP_CACHE_TTL_MS };
      return records;
    })
    .finally(() => {
      inFlight = undefined;
    });

  return inFlight;
}
