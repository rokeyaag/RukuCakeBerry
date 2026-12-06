import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { addProductReview, listProductReviews } from "@/server/db";

const createReviewSchema = z.object({
  productId: z.string().min(1),
  reviewerName: z.string().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(2).max(400),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId");
  if (!productId) {
    return NextResponse.json({ error: "productId is required" }, { status: 400 });
  }
  const reviews = listProductReviews(productId);
  return NextResponse.json({ reviews });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide name, rating (1-5), and comment." },
        { status: 400 }
      );
    }

    const result = addProductReview(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save review" },
      { status: 400 }
    );
  }
}
