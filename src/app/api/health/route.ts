import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { realPwpRecords } from "@/lib/schema";
import { logServerError } from "@/lib/security/request";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [summary] = await (await getDb())
      .select({
        recordsTotal: sql<number>`count(*)::int`,
        recordsEnriched: sql<number>`count(*) filter (where ${realPwpRecords.lastEnrichedAt} is not null)::int`,
        lastEnrichmentRun: sql<Date | null>`max(${realPwpRecords.lastEnrichedAt})`,
      })
      .from(realPwpRecords);

    const db =
      summary.recordsEnriched < summary.recordsTotal ? "degraded" : "ok";
    return Response.json(
      {
        status: db,
        service: "epr-verify",
        database: db,
        timestamp: new Date().toISOString(),
        db,
        records_total: summary.recordsTotal,
        records_enriched: summary.recordsEnriched,
        last_enrichment_run:
          summary.lastEnrichmentRun?.toISOString() ?? null,
      },
      {
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
        },
      },
    );
  } catch (error) {
    logServerError("Health database check failed", error);
    return Response.json(
      {
        status: "error",
        service: "epr-verify",
        database: "down",
        timestamp: new Date().toISOString(),
        db: "down",
        records_total: null,
        records_enriched: null,
        last_enrichment_run: null,
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
        },
      },
    );
  }
}
