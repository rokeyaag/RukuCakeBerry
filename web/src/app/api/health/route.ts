import { NextResponse } from "next/server";
import { listProducts } from "@/server/db";

export async function GET() {
  const products = listProducts({ includeInactive: true });
  return NextResponse.json({
    ok: true,
    brand: "RukuCakeBerry",
    website: "https://www.rukucakeberry.com",
    owner: "Rokeya Begum",
    totalCatalogItems: products.length,
    timestamp: new Date().toISOString(),
  });
}
