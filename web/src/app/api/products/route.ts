import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { CategorySlug } from "@/lib/types";
import {
  getOwnerSessionFromRequest,
  requireOwnerSession,
} from "@/server/auth";
import {
  createProduct,
  listProducts,
  updateProductStockOrStatus,
} from "@/server/db";
import { runProductFacebookAgent } from "@/server/fb-agent";

const updateProductSchema = z.object({
  id: z.string().min(1),
  stock: z.number().int().min(0).optional(),
  priceBdt: z.number().int().min(10).optional(),
  active: z.boolean().optional(),
});

const createProductSchema = z.object({
  nameBn: z.string().min(2),
  nameEn: z.string().min(2),
  descriptionBn: z.string().min(2),
  descriptionEn: z.string().min(2),
  category: z.enum([
    "winter-cakes",
    "signature-cakes",
    "pastry",
    "singara-somocha",
    "food-processing",
  ]),
  priceBdt: z.coerce.number().int().min(10),
  unitLabelBn: z.string().min(1).default("১ পিস"),
  unitLabelEn: z.string().min(1).default("1 Piece"),
  stock: z.coerce.number().int().min(0).default(15),
  isWinterSpecial: z.boolean().default(false),
  isFeatured: z.boolean().default(true),
  autoPostToFacebook: z.boolean().default(false),
  fbTone: z.enum(["warm", "offer", "urgent"]).default("warm"),
  imageUrl: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") ?? undefined;
  const winterOnly = searchParams.get("winter") === "true";
  const query = searchParams.get("q") ?? undefined;
  const includeInactiveRequested = searchParams.get("includeInactive") === "true";
  const includeInactive =
    includeInactiveRequested && Boolean(getOwnerSessionFromRequest(request));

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

export async function POST(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let rawFields: Record<string, unknown> = {};
    let savedImageUrl: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const imageFile = form.get("image");
      if (imageFile instanceof File && imageFile.size > 0) {
        const ext = imageFile.type.includes("png") ? "png" : "jpg";
        const fileName = `upload-${Date.now()}.${ext}`;
        const outDir = path.join(process.cwd(), "public", "products");
        mkdirSync(outDir, { recursive: true });
        const buffer = Buffer.from(await imageFile.arrayBuffer());
        writeFileSync(path.join(outDir, fileName), buffer);
        savedImageUrl = `/products/${fileName}`;
      }

      rawFields = {
        nameBn: String(form.get("nameBn") ?? ""),
        nameEn: String(form.get("nameEn") ?? ""),
        descriptionBn: String(form.get("descriptionBn") ?? ""),
        descriptionEn: String(form.get("descriptionEn") ?? ""),
        category: String(form.get("category") ?? "winter-cakes"),
        priceBdt: form.get("priceBdt") ?? 500,
        unitLabelBn: String(form.get("unitLabelBn") ?? "১ পিস"),
        unitLabelEn: String(form.get("unitLabelEn") ?? "1 Piece"),
        stock: form.get("stock") ?? 15,
        isWinterSpecial: String(form.get("isWinterSpecial")) === "true",
        isFeatured: String(form.get("isFeatured") ?? "true") === "true",
        autoPostToFacebook: String(form.get("autoPostToFacebook")) === "true",
        fbTone: String(form.get("fbTone") ?? "warm"),
        imageUrl: savedImageUrl ?? (form.get("imageUrl") ? String(form.get("imageUrl")) : undefined),
      };
    } else {
      rawFields = (await request.json()) as Record<string, unknown>;
    }

    const parsed = createProductSchema.safeParse(rawFields);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product upload details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const product = createProduct({
      nameBn: parsed.data.nameBn,
      nameEn: parsed.data.nameEn,
      descriptionBn: parsed.data.descriptionBn,
      descriptionEn: parsed.data.descriptionEn,
      category: parsed.data.category as CategorySlug,
      priceBdt: parsed.data.priceBdt,
      unitLabelBn: parsed.data.unitLabelBn,
      unitLabelEn: parsed.data.unitLabelEn,
      stock: parsed.data.stock,
      isWinterSpecial: parsed.data.isWinterSpecial,
      isFeatured: parsed.data.isFeatured,
      imageUrl: parsed.data.imageUrl,
    });

    let facebookAutoPost = null;
    if (parsed.data.autoPostToFacebook) {
      facebookAutoPost = await runProductFacebookAgent(product, {
        tone: parsed.data.fbTone,
      });
    }

    return NextResponse.json(
      { product, facebookAutoPost },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload product" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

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
