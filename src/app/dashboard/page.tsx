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

type RoleView = "PIBO" | "PWP";

const categoryTargets = [
  { category: "Cat I Rigid", target: 40, credits: 35 },
  { category: "Cat II Flexible", target: 35, credits: 28 },
  { category: "Cat III MLP", target: 25, credits: 14 },
];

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
  const today = new Date("2026-11-28T00:00:00Z").getTime();
  return Math.max(0, Math.ceil((expiry - today) / 86400000));
}

export default function DashboardPage() {
  const router = useRouter();
  const [activeView, setActiveView] = useState<RoleView>("PIBO");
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
  const registeredCapacity = 10000;
  const utilizedCapacity = 4200;
  const utilizationPercent = Math.round(
    (utilizedCapacity / registeredCapacity) * 100,
  );
  const ctoCountdown = daysUntil("2028-03-31");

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

        <nav
          aria-label="Dashboard role view"
          className="mb-6 flex w-full max-w-xl rounded-xl border border-slate-200 bg-white p-1"
        >
          <button
            type="button"
            onClick={() => setActiveView("PIBO")}
            className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold ${
              activeView === "PIBO"
                ? "bg-emerald-800 text-white"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Retail Brand (PIBO) View
          </button>
          <button
            type="button"
            onClick={() => setActiveView("PWP")}
            className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold ${
              activeView === "PWP"
                ? "bg-emerald-800 text-white"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            Plastic Recycler (PWP) View
          </button>
        </nav>

        {activeView === "PIBO" ? (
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
        ) : (
          <>
            <section
              aria-label="PWP processor status"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    Registered Annual Processing Capacity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">
                    {registeredCapacity.toLocaleString("en-IN")}{" "}
                    <span className="text-base font-medium text-slate-500">MT</span>
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    Utilized Capacity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">
                    {utilizationPercent}% 
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {utilizedCapacity.toLocaleString("en-IN")} MT utilized
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-row items-center justify-between pb-3">
                  <CardTitle className="text-sm font-medium text-slate-600">
                    SPCB CTO Validity
                  </CardTitle>
                  <Badge>Active</Badge>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tracking-tight">
                    {ctoCountdown}{" "}
                    <span className="text-base font-medium text-slate-500">
                      days
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Valid until 31 March 2028
                  </p>
                </CardContent>
              </Card>
            </section>

            <Card className="mt-6">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg">GSTIN Status</CardTitle>
                  <p className="mt-1 text-sm text-slate-500">
                    GSTIN 27AABCG1234F1Z5
                  </p>
                </div>
                <Badge>Active GSTIN</Badge>
              </CardHeader>
            </Card>

            <Card className="mt-6">
              <CardHeader>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle className="text-lg">Issued Certificates Ledger</CardTitle>
                  <Badge>Verified issuance evidence</Badge>
                </div>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Certificate ID</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Buyer</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {certificateLedger.map((certificate) => (
                      <TableRow key={certificate.certificateId}>
                        <TableCell>{certificate.date}</TableCell>
                        <TableCell className="font-medium">
                          {certificate.certificateId}
                        </TableCell>
                        <TableCell>{certificate.quantity}</TableCell>
                        <TableCell>{certificate.buyer}</TableCell>
                        <TableCell>
                          <Badge>{certificate.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </main>
  );
}
