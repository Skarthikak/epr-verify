import { asc, desc, eq, or } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { realPwpRecords } from "@/lib/schema";
import { logServerError } from "@/lib/security/request";

export const runtime = "nodejs";

export async function GET() {
  try {
    const records = await getDb()
      .select({
        id: realPwpRecords.id,
        unitName: realPwpRecords.unitName,
        stateCode: realPwpRecords.stateCode,
        sourceName: realPwpRecords.sourceName,
        fetchedAt: realPwpRecords.fetchedAt,
        factCheckStatus: realPwpRecords.factCheckStatus,
        factCheckNotes: realPwpRecords.factCheckNotes,
      })
      .from(realPwpRecords)
      .where(
        or(
          eq(realPwpRecords.factCheckStatus, "verified"),
          eq(realPwpRecords.factCheckStatus, "unverifiable"),
        ),
      )
      .orderBy(
        asc(realPwpRecords.stateCode),
        desc(realPwpRecords.fetchedAt),
      );

    const seenStates = new Set<string>();
    const samples = records.filter((record) => {
      if (seenStates.has(record.stateCode)) return false;
      seenStates.add(record.stateCode);
      return true;
    }).slice(0, 5);

    return Response.json(samples, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    logServerError("Real PWP sample records unavailable", error);
    return Response.json(
      { error: "Source-backed sample records are temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
