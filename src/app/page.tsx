import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-3" aria-label="EPR Verify home">
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-700 text-sm font-bold text-white">
            EV
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-950">
            EPR Verify
          </span>
        </Link>
        <Link
          href="/check"
          className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-emerald-700 hover:text-emerald-800"
        >
          Verify a certificate
        </Link>
      </header>

      <section className="mx-auto grid w-full max-w-6xl gap-12 px-6 pb-24 pt-16 md:grid-cols-[1.1fr_0.9fr] md:items-center md:pt-24">
        <div>
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-800">
            Traceable recycling. Clearer claims.
          </p>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-tight text-slate-950 sm:text-6xl">
            Trust the certificate, not just the claim.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Check an EPR certificate against issuer status, operating consent,
            GST registration, and registered processing capacity.
          </p>
          <Link
            href="/check"
            className="mt-9 inline-flex items-center gap-3 rounded-full bg-emerald-800 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-900"
          >
            Check a certificate
            <span aria-hidden="true">→</span>
          </Link>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            GST registration checks use the configured GSTIN API and may
            consume provider credits.
          </p>
        </div>

        <aside className="rounded-3xl border border-emerald-100 bg-white p-7 shadow-[0_24px_80px_-48px_rgba(15,77,59,0.35)] sm:p-9">
          <div className="flex items-center justify-between border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Verification workflow
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-950">
                Rules you can follow
              </p>
            </div>
            <span className="flex size-11 items-center justify-center rounded-full bg-emerald-50 text-xl text-emerald-800">
              ✓
            </span>
          </div>
          <ol className="mt-6 space-y-5">
            {[
              [
                "01",
                "Certificate record",
                "Find the certificate and check for duplicate references.",
              ],
              [
                "02",
                "Processor standing",
                "Confirm the processor is active and its CTO is current.",
              ],
              [
                "03",
                "GST registration",
                "Verify the processor GSTIN against live records.",
              ],
              [
                "04",
                "Capacity check",
                "Compare the trailing 12-month issuance with registered capacity.",
              ],
            ].map(([number, title, description]) => (
              <li key={number} className="flex gap-4">
                <span className="mt-0.5 text-xs font-semibold text-emerald-800">
                  {number}
                </span>
                <div>
                  <p className="font-semibold text-slate-900">{title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Independent checks. Transparent outcomes.</span>
          <span>
            Verification results reflect the records available at check time.
          </span>
        </div>
      </footer>
    </main>
  );
}
