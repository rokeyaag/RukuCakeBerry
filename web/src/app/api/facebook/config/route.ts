import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getFacebookConfig, saveFacebookConfig } from "@/server/db";

const saveConfigSchema = z.object({
  pageId: z.string().min(1),
  pageAccessToken: z.string().min(1),
  publicBaseUrl: z.string().optional(),
});

export async function GET() {
  const cfg = getFacebookConfig();
  return NextResponse.json({
    configured: cfg.configured,
    pageId: cfg.pageId,
    publicBaseUrl: cfg.publicBaseUrl,
    hasToken: Boolean(cfg.pageAccessToken),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = saveConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Page ID and Page Access Token are required." },
        { status: 400 }
      );
    }
    const saved = saveFacebookConfig(parsed.data);
    return NextResponse.json({
      configured: saved.configured,
      pageId: saved.pageId,
      publicBaseUrl: saved.publicBaseUrl,
      hasToken: Boolean(saved.pageAccessToken),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save Facebook settings" },
      { status: 500 }
    );
  }
}
