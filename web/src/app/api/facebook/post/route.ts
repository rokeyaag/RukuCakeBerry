import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/server/auth";
import { getProductById } from "@/server/db";
import { runProductFacebookAgent } from "@/server/fb-agent";

const postSchema = z.object({
  productId: z.string().min(1),
  tone: z.enum(["warm", "offer", "urgent"]).default("warm"),
});

export async function POST(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "productId is required" },
        { status: 400 }
      );
    }

    const product = getProductById(parsed.data.productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const result = await runProductFacebookAgent(product, {
      tone: parsed.data.tone,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Auto-post failed" },
      { status: 500 }
    );
  }
}
