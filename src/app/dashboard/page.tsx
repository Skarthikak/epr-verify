"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import SummaryStat from "@/components/SummaryStat";
import StatusDot from "@/components/StatusDot";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const categoryTargets = [
  { category: "Cat I Rigid", target: 40, credits: 35 },
  { category: "Cat II Flexible", target: 35, credits: 28 },
  { category: "Cat III MLP", target: 25, credits: 14 },
];

export default function DashboardPage() {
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

  const totalTarget = categoryTargets.reduce((sum, row) => sum + row.target, 0);
  const totalCredits = categoryTargets.reduce((sum, row) => sum + row.credits, 0);
  const netGap = totalTarget - totalCredits;
  const compensationExposure = netGap * 5000;

  if (isAuthorized === null) {
    return (
      <main className="app-main">
        <div className="content-width">
          <p className="text-secondary text-sm">Loading dashboard…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="app-main">
      <div className="content-width">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">PIBO workspace</p>
            <h1 className="section-title">Dashboard</h1>
          </div>
          <span className="sample-note">
            {supabaseConfigured ? "Sample figures" : "Demo mode"}
          </span>
        </header>

        <section className="summary-grid" aria-label="EPR summary">
          <SummaryStat
            label="EPR target"
            value={`${totalTarget} t`}
            note="Across listed categories"
            tone="blue"
          />
          <SummaryStat
            label="Credits held"
            value={`${totalCredits} t`}
            note="Sample figures"
            tone="green"
          />
          <SummaryStat
            label="Net gap"
            value={`${netGap} t`}
            note="Target less credits"
            tone="red"
          />
          <SummaryStat
            label="Illustrative exposure"
            value={`₹${compensationExposure.toLocaleString("en-IN")}`}
            note="Sample calculation"
            tone="amber"
          />
        </section>

        <section className="mt-6" aria-labelledby="category-position">
          <div className="mb-3">
            <h2 id="category-position" className="section-title">
              Category-wise EPR position
            </h2>
            <p className="section-description">
              Example targets and credits; not connected to a live account ledger.
            </p>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">EPR target</th>
                  <th scope="col">Credits held</th>
                  <th scope="col">Category gap</th>
                </tr>
              </thead>
              <tbody>
                {categoryTargets.map((row) => {
                  const gap = row.target - row.credits;
                  return (
                    <tr key={row.category}>
                      <td className="data-table__primary">{row.category}</td>
                      <td>{row.target} tonnes</td>
                      <td>{row.credits} tonnes</td>
                      <td>
                        <span
                          className={`inline-status ${gap > 0 ? "text-red" : "text-green"}`}
                        >
                          <StatusDot tone={gap > 0 ? "red" : "green"} />
                          {gap} tonnes
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold">Rule 11A certificate proof</h2>
            <p className="section-description">
              Open the illustrative public QR page.
            </p>
          </div>
          <Link href="/qr/CPCB-EPR-2026-VALID01" className="btn btn--secondary">
            View sample QR <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>
    </main>
  );
}
