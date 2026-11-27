import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const instant = false;

type CertificatePageProps = {
  params: Promise<{ id: string }>;
};

const certificate = {
  brandName: "EPR Verify",
  compliant: true,
  recycledContent: "45%",
  lastVerified: "27 November 2026",
  processor: "GreenCycle Materials Pvt. Ltd.",
};

export default async function CertificatePage({
  params,
}: CertificatePageProps) {
  const { id } = await params;
  const reportHref = `mailto:support@eprverify.example?subject=${encodeURIComponent(
    `Issue reported for certificate ${id}`,
  )}`;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8 sm:py-12">
      <Card className="w-full max-w-md overflow-hidden">
        <div className="h-1.5 bg-emerald-700" aria-hidden="true" />
        <CardHeader className="px-6 pb-5 pt-7 sm:px-8">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">
            {certificate.brandName}
          </p>
          <CardTitle className="pt-1 text-2xl">Certificate details</CardTitle>
          <CardDescription>
            Public verification information for this certificate.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-7 sm:px-8">
          <Badge
            variant={certificate.compliant ? "default" : "destructive"}
            className="px-3 py-1 text-sm"
          >
            EPR Status: {certificate.compliant ? "Compliant" : "Non-Compliant"}
          </Badge>

          <dl className="mt-7 divide-y divide-slate-100">
            <div className="flex items-start justify-between gap-4 py-4 first:pt-0">
              <dt className="text-sm text-slate-500">Recycled Content</dt>
              <dd className="text-right text-sm font-semibold text-slate-950">
                {certificate.recycledContent}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 py-4">
              <dt className="text-sm text-slate-500">Last Verified</dt>
              <dd className="text-right text-sm font-medium text-slate-900">
                {certificate.lastVerified}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4 py-4 last:pb-0">
              <dt className="text-sm text-slate-500">Processor</dt>
              <dd className="max-w-[65%] text-right text-sm font-medium text-slate-900">
                {certificate.processor}
              </dd>
            </div>
          </dl>

          <a
            href={reportHref}
            className="mt-7 flex min-h-11 w-full items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 transition hover:border-emerald-700 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Report Issue
          </a>
        </CardContent>
      </Card>
    </main>
  );
}
