import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listProducts, updateProductStockOrStatus } from "@/server/db";

const updateProductSchema = z.object({
  id: z.string().min(1),
  stock: z.number().int().min(0).optional(),
  priceBdt: z.number().int().min(10).optional(),
  active: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") ?? undefined;
  const winterOnly = searchParams.get("winter") === "true";
  const query = searchParams.get("q") ?? undefined;
  const includeInactive = searchParams.get("includeInactive") === "true";

  const products = listProducts({
    category,
    winterOnly,
    query,
    includeInactive,
  });

  return NextResponse.json({
    products,
    count: products.length,
  });
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = updateProductStockOrStatus(parsed.data.id, {
      stock: parsed.data.stock,
      priceBdt: parsed.data.priceBdt,
      active: parsed.data.active,
    });
    if (!updated) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product" },
      { status: 500 }
    );
  }
}
