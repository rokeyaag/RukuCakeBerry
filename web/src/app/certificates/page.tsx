import { CertificatesHub } from "@/components/CertificatesHub";
import { listCertificates } from "@/server/db";

export const dynamic = "force-dynamic";

export default function CertificatesPage() {
  const certificates = listCertificates();
  return <CertificatesHub initialCertificates={certificates} />;
}
