import { asc, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { realPwpRecords } from "@/lib/schema";
import { logServerError } from "@/lib/security/request";

export const runtime = "nodejs";

export async function GET() {
  try {
    const db = getDb();
    const [samples, [totalRecords]] = await Promise.all([
      db
        .selectDistinctOn([realPwpRecords.stateCode], {
          id: realPwpRecords.id,
          unitName: realPwpRecords.unitName,
          stateCode: realPwpRecords.stateCode,
          sourceName: realPwpRecords.sourceName,
          fetchedAt: realPwpRecords.fetchedAt,
          factCheckStatus: realPwpRecords.factCheckStatus,
        })
        .from(realPwpRecords)
        .where(eq(realPwpRecords.factCheckStatus, "unverifiable"))
        .orderBy(
          asc(realPwpRecords.stateCode),
          desc(realPwpRecords.fetchedAt),
        )
        .limit(5),
      db.select({ total: count() }).from(realPwpRecords),
    ]);

    return Response.json(
      { samples, totalRecords: totalRecords.total },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    logServerError("Real PWP sample records unavailable", error);
    return Response.json(
      { error: "Source-backed sample records are temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
