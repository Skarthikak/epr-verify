import { setDefaultResultOrder } from "node:dns";
import postgres from "postgres";
import {
  scoreBehavioralSamples,
  type BehavioralSample,
} from "../src/lib/verify/advanced-checks/behavioral-anomaly.ts";
import { detectNetworkAnomalies } from "../src/lib/verify/advanced-checks/network-anomaly.ts";

type PwpRow = {
  pwp_id: string;
  capacity_kg: string;
  registered_at: Date | null;
};
type CertificateRow = {
  pwp_id: string;
  pibo_id: string;
  quantity_kg: string;
  issue_date: Date;
};

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required for batch anomaly analysis.");
  setDefaultResultOrder("ipv4first");
  const sql = postgres(url, {
    max: 1,
    connect_timeout: 10,
    ssl: process.env.DATABASE_SSL === "true" ? "require" : false,
  });
  try {
    const pwps = await sql<PwpRow[]>`
      select r.pwp_id, r.registered_capacity_kg as capacity_kg, p.registered_at
      from public.pwp_records r
      join public.pwps p on p.id = r.pwp_id
    `;
    const certs = await sql<CertificateRow[]>`
      select pwp_id, pibo_id, quantity_kg, issue_date
      from public.certificates
      where issue_date >= now() - interval '90 days'
        and issue_date <= now()
    `;
    const now = Date.now();
    const grouped = new Map<string, CertificateRow[]>();
    for (const certificate of certs) {
      grouped.set(certificate.pwp_id, [
        ...(grouped.get(certificate.pwp_id) ?? []),
        certificate,
      ]);
    }

    const samples: BehavioralSample[] = pwps.map((pwp) => {
      const rows = grouped.get(pwp.pwp_id) ?? [];
      const last7 = rows.filter(
        (row) => now - row.issue_date.getTime() <= 7 * 86_400_000,
      );
      const last30 = rows.filter(
        (row) => now - row.issue_date.getTime() <= 30 * 86_400_000,
      );
      const quantity90 = rows.reduce(
        (sum, row) => sum + Number(row.quantity_kg),
        0,
      );
      const meanDaily90 = quantity90 / 90;
      const maxDaily7 = last7.reduce(
        (sum, row) => sum + Number(row.quantity_kg),
        0,
      ) / 7;
      const capacity = Number(pwp.capacity_kg);
      const issuedYear = rows.reduce(
        (sum, row) => sum + Number(row.quantity_kg),
        0,
      );
      const round = rows.filter(
        (row) => Number(row.quantity_kg) % 1000 === 0,
      ).length;
      return {
        pwpId: pwp.pwp_id,
        features: {
          dailyIssuanceRate:
            last30.reduce((sum, row) => sum + Number(row.quantity_kg), 0) / 30,
          capacityUtilizationPct:
            capacity > 0 ? (issuedYear / capacity) * 100 : 0,
          daysSinceRegistration: pwp.registered_at
            ? Math.max(0, (now - pwp.registered_at.getTime()) / 86_400_000)
            : 0,
          ctoToCertRatio: 0,
          roundNumberFrequency: rows.length ? round / rows.length : 0,
          burstScore: meanDaily90 > 0 ? maxDaily7 / meanDaily90 : 0,
        },
      };
    });
    const scores = scoreBehavioralSamples(samples);
    const cutoff =
      [...scores].sort((a, b) => b.score - a.score)[
        Math.max(0, Math.ceil(scores.length * 0.05) - 1)
      ]?.score ?? 1;
    const capacities = pwps.map((row) => ({
      pwpId: row.pwp_id,
      capacityKg: Number(row.capacity_kg),
    }));
    const network = detectNetworkAnomalies({
      certificates: certs.map((row) => ({
        pwpId: row.pwp_id,
        piboId: row.pibo_id,
        quantityKg: Number(row.quantity_kg),
      })),
      capacities,
    });
    await sql`begin`;
    try {
      await sql`delete from public.anomaly_scores`;
      for (const scored of scores) {
        const sample = samples.find((row) => row.pwpId === scored.pwpId)!;
        await sql`
          insert into public.anomaly_scores (pwp_id, score, features)
          values (${scored.pwpId}::uuid, ${scored.score}, ${sql.json(sample.features)})
        `;
      }

      await sql`delete from public.network_anomalies`;
      for (const anomaly of network) {
        await sql`
          insert into public.network_anomalies (
            community_id, pwp_ids, pibo_ids, total_certs_kg,
            total_capacity_kg, ratio, severity
          ) values (
            ${anomaly.communityId}, ${sql.json(anomaly.pwpIds)},
            ${sql.json(anomaly.piboIds)}, ${anomaly.totalCertsKg},
            ${anomaly.totalCapacityKg}, ${anomaly.ratio},
            ${anomaly.ratio >= 3 ? "high" : anomaly.ratio >= 2 ? "medium" : "low"}
          )
        `;
      }
      await sql`commit`;
    } catch (error) {
      await sql`rollback`;
      throw error;
    }
    console.log(
      `Batch anomaly analysis stored ${scores.length} PWP scores and ${network.length} network alerts; 95th percentile score ${cutoff.toFixed(4)}.`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  const errorType = error instanceof Error ? error.name : "UnknownError";
  console.error(`Batch anomaly analysis failed (${errorType}).`);
  process.exitCode = 1;
});
