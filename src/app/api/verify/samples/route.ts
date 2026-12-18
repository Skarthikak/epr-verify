import { asc, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { realPwpRecords } from "@/lib/schema";
import { logServerError } from "@/lib/security/request";
import { z } from "zod";

export const runtime = "nodejs";

const sampleRecordSchema = z
  .object({
    id: z.string().uuid(),
    unitName: z.string().min(1).max(256),
    stateCode: z.string().min(1).max(32),
    sourceName: z.enum(["CPCB_PWP_PDF", "MPCB_DASHBOARD"]),
    fetchedAt: z.date(),
  })
  .strict();

export async function GET() {
  try {
    const db = await getDb();
    const [samples, [totalRecords]] = await Promise.all([
      db
        .selectDistinctOn([realPwpRecords.stateCode], {
          id: realPwpRecords.id,
          unitName: realPwpRecords.unitName,
          stateCode: realPwpRecords.stateCode,
          sourceName: realPwpRecords.sourceName,
          fetchedAt: realPwpRecords.fetchedAt,
        })
        .from(realPwpRecords)
        .where(eq(realPwpRecords.factCheckStatus, "unverifiable"))
        .orderBy(
          asc(realPwpRecords.stateCode),
          desc(realPwpRecords.fetchedAt),
        )
        .limit(5),
      db
        .select({ total: count() })
        .from(realPwpRecords)
        .where(eq(realPwpRecords.factCheckStatus, "unverifiable")),
    ]);
    const publicSamples = z.array(sampleRecordSchema).parse(samples);

    return Response.json(
      { samples: publicSamples, totalRecords: totalRecords.total },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    logServerError("Real PWP sample records unavailable", error);
    return Response.json(
      {
        error: "Source-backed sample records are temporarily unavailable.",
        reasonCode: "SAMPLE_SOURCE_UNAVAILABLE",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
