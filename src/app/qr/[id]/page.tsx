import { notFound } from "next/navigation";
import CertificateLookup from "@/components/CertificateLookup";
import { normalizeCertificateId } from "@/lib/verify/certificate-id";

type CertificatePageProps = {
  params: Promise<{ id: string }>;
};

export default async function CertificatePage({
  params,
}: CertificatePageProps) {
  const { id } = await params;
  const certId = normalizeCertificateId(id);
  if (!certId) notFound();

  return <CertificateLookup certId={certId} />;
}
