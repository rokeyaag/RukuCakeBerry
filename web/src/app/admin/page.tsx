import { AdminDashboard } from "@/components/AdminDashboard";
import { OwnerLoginCard } from "@/components/OwnerLoginCard";
import {
  getOwnerSessionFromCookies,
  isUsingStarterPassword,
  isUsingStarterPin,
} from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getOwnerSessionFromCookies();
  if (!session) {
    return <OwnerLoginCard />;
  }

  return (
    <AdminDashboard
      initialUsername={session.username}
      initialUsingStarterPassword={isUsingStarterPassword(session.username)}
      initialUsingStarterPin={isUsingStarterPin(session.username)}
    />
  );
}
