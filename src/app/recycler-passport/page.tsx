"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CapacityBar from "@/components/CapacityBar";
import SummaryStat from "@/components/SummaryStat";
import StatusDot from "@/components/StatusDot";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const certificateLedger = [
  {
    date: "2026-11-20",
    certificateId: "CPCB-EPR-2026-VALID01",
    quantity: "4200 MT",
    buyer: "Unilever India Limited",
    status: "VERIFIED",
  },
  {
    date: "2026-10-14",
    certificateId: "CPCB-EPR-2026-REC-084",
    quantity: "2100 MT",
    buyer: "Hindustan Consumer Products",
    status: "VERIFIED",
  },
  {
    date: "2026-09-08",
    certificateId: "CPCB-EPR-2026-REC-061",
    quantity: "1800 MT",
    buyer: "BlueStar Packaging India",
    status: "VERIFIED",
  },
];

function daysUntil(date: string): number {
  const expiry = new Date(`${date}T23:59:59Z`).getTime();
  const now = new Date();
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return Math.max(0, Math.ceil((expiry - today) / 86400000));
}

export default function RecyclerPassportPage() {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  useEffect(() => {
    if (!supabaseConfigured) {
      setIsAuthorized(true);
      return;
    }

    let cancelled = false;
    void createSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => {
        if (cancelled) return;
        if (!data.user) {
          router.replace("/login");
          return;
        }
        setIsAuthorized(true);
      })
      .catch(() => {
        if (!cancelled) router.replace("/login");
      });

    return () => {
      cancelled = true;
    };
  }, [router, supabaseConfigured]);

  const registeredCapacity = 10000;
  const utilizedCapacity = 4200;
  const utilizationPercent = Math.round(
    (utilizedCapacity / registeredCapacity) * 100,
  );
  const ctoCountdown = daysUntil("2028-03-31");

  if (isAuthorized === null) {
    return (
      <main className="app-main">
        <div className="content-width">
          <p className="text-secondary text-sm">Loading recycler passport…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="app-main">
      <div className="content-width">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">PWP workspace</p>
            <h1 className="section-title">Recycler passport</h1>
          </div>
          <span className="sample-note">
            {supabaseConfigured ? "Sample figures" : "Demo mode"}
          </span>
        </header>

        <section className="summary-grid" aria-label="Processor summary">
          <SummaryStat
            label="Registered capacity"
            value={`${registeredCapacity.toLocaleString("en-IN")} MT`}
            note="Annual sample figure"
            tone="blue"
          />
          <SummaryStat
            label="Capacity utilization"
            value={`${utilizationPercent}%`}
            note={`${utilizedCapacity.toLocaleString("en-IN")} MT sample volume`}
            tone="green"
          />
          <SummaryStat
            label="SPCB CTO"
            value="Active"
            note={`${ctoCountdown} days to listed expiry`}
            tone="green"
          />
          <SummaryStat
            label="Ledger entries"
            value={String(certificateLedger.length)}
            note="Illustrative records"
          />
        </section>

        <section className="capacity-panel mt-4" aria-label="Capacity utilization">
          <CapacityBar value={utilizationPercent} />
        </section>

        <section className="panel mt-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow">GSTIN status</p>
            <p className="font-mono text-sm">27AABCG1234F1Z5</p>
          </div>
          <span className="inline-status text-green">
            <StatusDot tone="green" />
            Active · sample
          </span>
        </section>

        <section className="mt-6" aria-labelledby="issued-ledger">
          <div className="mb-3">
            <h2 id="issued-ledger" className="section-title">
              Issued certificates ledger
            </h2>
            <p className="section-description">
              Illustrative entries, not a live connected ledger.
            </p>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Certificate ID</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Buyer</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {certificateLedger.map((certificate) => (
                  <tr key={certificate.certificateId}>
                    <td>{certificate.date}</td>
                    <td className="data-table__primary">
                      {certificate.certificateId}
                    </td>
                    <td>{certificate.quantity}</td>
                    <td>{certificate.buyer}</td>
                    <td>
                      <span className="inline-status text-green">
                        <StatusDot tone="green" />
                        {certificate.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
