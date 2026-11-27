import { redirect } from "next/navigation";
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
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const instant = false;

const annualTarget = 100;
const creditsHeld = 77;

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const gap = annualTarget - creditsHeld;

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
          <p className="mt-2 text-slate-600">
            Your annual target and recycling credit position.
          </p>
        </header>

        <section
          aria-label="Compliance summary"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">
                Annual Target
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">
                {annualTarget}{" "}
                <span className="text-base font-medium text-slate-500">
                  tonnes
                </span>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">
                Credits Held
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">
                {creditsHeld}{" "}
                <span className="text-base font-medium text-slate-500">
                  tonnes
                </span>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">
                Gap
              </CardTitle>
              {gap > 0 && <Badge variant="destructive">Action required</Badge>}
            </CardHeader>
            <CardContent>
              <p
                className={`text-3xl font-semibold tracking-tight ${
                  gap > 0 ? "text-red-700" : "text-slate-950"
                }`}
              >
                {gap}{" "}
                <span
                  className={`text-base font-medium ${
                    gap > 0 ? "text-red-600" : "text-slate-500"
                  }`}
                >
                  tonnes
                </span>
              </p>
            </CardContent>
          </Card>
        </section>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="text-lg">Recent Transactions</CardTitle>
          </CardHeader>
          <CardContent className="px-0 pb-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>PWP</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="h-24 text-center text-slate-500"
                  >
                    No recent transactions.
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
