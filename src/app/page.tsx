import Link from "next/link";
import BentoCard from "@/components/BentoCard";
import StatusDot from "@/components/StatusDot";

export default function HomePage() {
  return (
    <main className="app-main home-main">
      <section className="home-hero">
        <h1>EPR Verify</h1>
        <p className="home-hero__tagline">Scan. Verify. Trust.</p>
        <p className="home-hero__description">
          India&apos;s plastic rules require EPR evidence. EPR Verify checks
          certificate details against the records available to this deployment
          and returns a clear status.
        </p>
        <Link href="/check" className="btn btn--primary home-hero__cta">
          Verify a Certificate <span aria-hidden="true">→</span>
        </Link>
      </section>

      <section className="home-bento bento-grid" aria-label="Verification outcomes">
        <BentoCard
          title={
            <>
              <StatusDot tone="green" />
              Verified
            </>
          }
        >
          <p>
            Available required records pass the configured checks. This is not
            proof that physical recycling took place.
          </p>
        </BentoCard>
        <BentoCard
          title={
            <>
              <StatusDot tone="red" />
              Flagged
            </>
          }
        >
          <p>
            A mismatch or anomaly was found. Review the reason and evidence
            available in the result.
          </p>
        </BentoCard>
        <BentoCard
          title={
            <>
              <StatusDot tone="amber" />
              Unavailable
            </>
          }
        >
          <p>
            A required source could not be reached. Unavailable is not a finding
            that the certificate is fake.
          </p>
        </BentoCard>
      </section>

      <section className="home-how" aria-labelledby="how-it-works">
        <h2 id="how-it-works">How it works</h2>
        <div className="steps-row">
          <article className="step-card">
            <span className="step-card__number">1</span>
            <p>Scan a QR code or enter a certificate ID.</p>
          </article>
          <article className="step-card">
            <span className="step-card__number">2</span>
            <p>Up to 13 checks evaluate the available evidence.</p>
          </article>
          <article className="step-card">
            <span className="step-card__number">3</span>
            <p>Review a clear verdict and its available reasons.</p>
          </article>
        </div>
      </section>
    </main>
  );
}
