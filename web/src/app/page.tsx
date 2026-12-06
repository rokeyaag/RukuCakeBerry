import { CakeBerryStorefront } from "@/components/CakeBerryStorefront";
import { listProducts } from "@/server/db";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const products = listProducts({ includeInactive: false });
  return <CakeBerryStorefront initialProducts={products} />;
}
