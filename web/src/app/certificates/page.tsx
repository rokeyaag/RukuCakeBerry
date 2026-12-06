import { CertificatesHub } from "@/components/CertificatesHub";
import { getOwnerSessionFromCookies } from "@/server/auth";
import { listCertificates } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  const [certificates, session] = await Promise.all([
    Promise.resolve(listCertificates()),
    getOwnerSessionFromCookies(),
  ]);

  return (
    <CertificatesHub
      initialCertificates={certificates}
      initialIsOwner={Boolean(session)}
    />
  );
}
