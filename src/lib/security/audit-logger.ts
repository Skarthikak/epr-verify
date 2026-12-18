import "server-only";
import { createHash } from "node:crypto";
import { desc, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { auditLog } from "@/lib/schema";

type AuditEntry = {
  actorId?: string | null;
  action: string;
  targetTable: string;
  targetId: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
};

export async function appendAuditEntry(entry: AuditEntry) {
  const db = await getDb();

  await db.transaction(async (transaction) => {
    await transaction.execute(sql`select pg_advisory_xact_lock(73410921)`);

    const [previous] = await transaction
      .select({ currentHash: auditLog.currentHash })
      .from(auditLog)
      .orderBy(desc(auditLog.id))
      .limit(1);
    const prevHash = previous?.currentHash ?? null;
    const createdAt = new Date();
    const payload = {
      actorId: entry.actorId ?? null,
      action: entry.action,
      targetTable: entry.targetTable,
      targetId: entry.targetId,
      oldValues: entry.oldValues ?? null,
      newValues: entry.newValues ?? null,
      prevHash,
      createdAt: createdAt.toISOString(),
    };
    const currentHash = createHash("sha256")
      .update(JSON.stringify(payload))
      .digest("hex");

    await transaction.insert(auditLog).values({
      ...entry,
      actorId: entry.actorId ?? null,
      oldValues: entry.oldValues ?? null,
      newValues: entry.newValues ?? null,
      prevHash,
      currentHash,
      createdAt,
    });
  });
}
