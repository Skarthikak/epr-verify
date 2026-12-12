import VerdictBadge from "@/components/VerdictBadge";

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
    <main className="app-main app-main--center">
      <div className="content-width content-width--compact">
        <p className="qr-header">{certificate.brandName}</p>
        <div className="flex justify-center">
          <VerdictBadge
            verdict={certificate.compliant ? "VERIFIED" : "FLAGGED"}
            size="large"
          />
        </div>
        <p className="qr-summary">
          Sample status · {certificate.processor}
        </p>

        <section className="panel" aria-label="Certificate details">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="section-title">Certificate details</h1>
            <span className="sample-note">Demo data</span>
          </div>
          <dl className="detail-list">
            <div className="detail-row">
              <dt>Certificate ID</dt>
              <dd className="monospace">{id}</dd>
            </div>
            <div className="detail-row">
              <dt>Company</dt>
              <dd>{certificate.processor}</dd>
            </div>
            <div className="detail-row">
              <dt>Recycled content</dt>
              <dd>{certificate.recycledContent}</dd>
            </div>
            <div className="detail-row">
              <dt>Sample date</dt>
              <dd>{certificate.lastVerified}</dd>
            </div>
            <div className="detail-row">
              <dt>Fingerprint</dt>
              <dd className="monospace">Not available in demo</dd>
            </div>
          </dl>
        </section>

        <section className="mt-6" aria-labelledby="what-this-means">
          <h2 id="what-this-means" className="text-sm font-bold">
            What does this mean?
          </h2>
          <p className="qr-explanation mt-2">
            This page displays sample content, not a live check against
            government records. A sample verdict does not confirm that physical
            recycling occurred.
          </p>
        </section>

        <a href={reportHref} className="btn btn--secondary btn--full mt-6">
          Report issue
        </a>
        <p className="qr-powered">Powered by EPR Verify</p>
      </div>
    </main>
  );
}
