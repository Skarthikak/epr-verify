"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

const certificateLedger = [
  { date: "2026-11-20", certificateId: "CPCB-EPR-2026-VALID01", quantity: "4200 MT", buyer: "Unilever India Limited", status: "VERIFIED" },
  { date: "2026-10-14", certificateId: "CPCB-EPR-2026-REC-084", quantity: "2100 MT", buyer: "Hindustan Consumer Products", status: "VERIFIED" },
  { date: "2026-09-08", certificateId: "CPCB-EPR-2026-REC-061", quantity: "1800 MT", buyer: "BlueStar Packaging India", status: "VERIFIED" },
];

function daysUntil(date: string): number {
  const expiry = new Date(`${date}T23:59:59Z`).getTime();
  const today = new Date("2026-11-28T00:00:00Z").getTime();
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
      <main className="flex min-h-screen items-center justify-center px-4">
        <p className="text-sm text-slate-600">Loading recycler passport...</p>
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
            Recycler passport
          </h1>
          {supabaseConfigured ? null : (
            <Badge className="mt-3">Demo Mode</Badge>
          )}
        </header>

        <section aria-label="PWP processor status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Registered Annual Processing Capacity</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">
                {registeredCapacity.toLocaleString("en-IN")} <span className="text-base font-medium text-slate-500">MT</span>
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">Utilized Capacity</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">{utilizationPercent}%</p>
              <p className="mt-1 text-xs text-slate-500">{utilizedCapacity.toLocaleString("en-IN")} MT utilized</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">SPCB CTO Validity</CardTitle>
              <Badge>Active</Badge>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">
                {ctoCountdown} <span className="text-base font-medium text-slate-500">days</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">Valid until 31 March 2028</p>
            </CardContent>
          </Card>
        </section>

        <Card className="mt-6">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg">GSTIN Status</CardTitle>
              <p className="mt-1 text-sm text-slate-500">GSTIN 27AABCG1234F1Z5</p>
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
                    <TableCell className="font-medium">{certificate.certificateId}</TableCell>
                    <TableCell>{certificate.quantity}</TableCell>
                    <TableCell>{certificate.buyer}</TableCell>
                    <TableCell><Badge>{certificate.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
