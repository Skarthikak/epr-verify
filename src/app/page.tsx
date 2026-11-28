import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="flex items-center justify-center gap-2 bg-emerald-950 text-emerald-100 text-xs sm:text-sm py-2.5 px-4 text-center font-medium">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-800 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-100">
          <span className="size-1.5 rounded-full bg-emerald-300" aria-hidden="true" />
          LIVE
        </span>
        <span>6-Point Automated Verification Engine &bull; Aligned with PWM Rules 2026 Amendment</span>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-16">
        <header className="max-w-3xl space-y-4">
          <span className="inline-block rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 text-xs font-semibold tracking-wide uppercase">
            EPR Verify &bull; Live B2B Compliance Infrastructure
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-zinc-950">
            EPR compliance infrastructure for India&apos;s plastic ecosystem
          </h1>
          <p className="text-lg text-zinc-600 leading-relaxed">
            Verify certificates, track producer obligations, and surface recycler capacity through
            one operational platform for auditors, brands, and plastic recyclers.
          </p>
        </header>

        <section className="mt-12 grid gap-6 md:grid-cols-3">
          <Link
            href="/check"
            className="group rounded-xl border border-zinc-200 bg-white p-6 shadow-sm hover:border-emerald-600 transition"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              For Independent Auditors &amp; Consultancies
            </div>
            <h2 className="mt-2 text-xl font-bold text-zinc-900 group-hover:text-emerald-700">
              Batch &amp; Single Certificate Due Diligence
            </h2>
            <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
              Single and batch CSV lookup across CPCB registry, SPCB CTO validity, GSTIN status, and
              12-month plant capacity caps with printable SHA-256 audit dossiers.
            </p>
            <div className="mt-4 text-sm font-semibold text-emerald-700">
              Launch Checker &rarr;
            </div>
          </Link>

          <Link
            href="/dashboard"
            className="group rounded-xl border border-zinc-200 bg-white p-6 shadow-sm hover:border-emerald-600 transition"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              For Retail &amp; FMCG Brands (PIBOs)
            </div>
            <h2 className="mt-2 text-xl font-bold text-zinc-900 group-hover:text-blue-700">
              Live Target Gap, Compensation Risk &amp; Rule 11A QR Codes
            </h2>
            <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
              Track category-wise EPR targets vs. verified credits held, monitor environmental
              compensation exposure, and generate Rule 11A consumer QR pages.
            </p>
            <div className="mt-4 text-sm font-semibold text-blue-700">
              Open Brand Dashboard &rarr;
            </div>
          </Link>

          <Link
            href="/dashboard?role=pwp"
            className="group rounded-xl border border-zinc-200 bg-white p-6 shadow-sm hover:border-emerald-600 transition"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-700">
              For Plastic Recyclers (PWPs)
            </div>
            <h2 className="mt-2 text-xl font-bold text-zinc-900 group-hover:text-amber-700">
              Verified Capacity Passport &amp; CTO Status
            </h2>
            <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
              Demonstrate active SPCB CTO status, clean GSTIN standing, and verified capacity
              utilization to close credit sales directly with Tier-1 retail buyers.
            </p>
            <div className="mt-4 text-sm font-semibold text-amber-700">
              View Recycler Passport &rarr;
            </div>
          </Link>
        </section>
      </div>
    </main>
  );
}
