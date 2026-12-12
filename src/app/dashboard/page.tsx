"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

  const netGap = categoryTargets.reduce(
    (sum, row) => sum + (row.target - row.credits),
    0,
  );
  const compensationExposure = netGap * 5000;
  if (isAuthorized === null) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <p className="text-sm text-slate-600">Loading compliance dashboard...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">
            EPR Verify
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Compliance dashboard
          </h1>
          {supabaseConfigured ? null : (
            <Badge className="mt-3">Demo Mode</Badge>
          )}
        </header>

        <>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Category-wise EPR Position</CardTitle>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead>EPR Target</TableHead>
                      <TableHead>Verified Credits Held</TableHead>
                      <TableHead>Category Gap</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categoryTargets.map((row) => {
                      const gap = row.target - row.credits;
                      return (
                        <TableRow key={row.category}>
                          <TableCell className="font-medium">{row.category}</TableCell>
                          <TableCell>{row.target} tonnes</TableCell>
                          <TableCell>{row.credits} tonnes</TableCell>
                          <TableCell>
                            <span className={gap > 0 ? "font-semibold text-red-700" : ""}>
                              {gap} tonnes
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <section
              aria-label="PIBO compliance exposure"
              className="mt-6 grid gap-4 sm:grid-cols-2"
            >
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    Net Compliance Gap
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight text-red-700">
                    {netGap}{" "}
                    <span className="text-base font-medium text-red-600">
                      tonnes
                    </span>
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    Environmental Compensation Exposure
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">
                    ₹{compensationExposure.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Calculated at ₹5,000 per tonne
                  </p>
                </CardContent>
              </Card>
            </section>

            <Card className="mt-6">
              <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
                <div>
                  <p className="font-semibold text-slate-950">
                    Publish Rule 11A certificate proof
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Generate a public QR for the verified sample certificate.
                  </p>
                </div>
                <Link
                  href="/qr/CPCB-EPR-2026-VALID01"
                  className="flex min-h-11 items-center justify-center rounded-lg bg-emerald-800 px-4 text-sm font-semibold text-white transition hover:bg-emerald-900"
                >
                  Generate Rule 11A QR Code
                </Link>
              </CardContent>
            </Card>
        </>
      </div>
    </main>
  );
}
