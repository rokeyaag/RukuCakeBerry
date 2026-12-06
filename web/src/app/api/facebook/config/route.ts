import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/server/auth";
import { getFacebookConfig, saveFacebookConfig } from "@/server/db";

const saveConfigSchema = z.object({
  pageId: z.string().min(1),
  pageAccessToken: z.string().optional(),
  publicBaseUrl: z.string().optional(),
});

function maskToken(token: string): string {
  if (!token) return "";
  if (token.length <= 6) return "••••••";
  return `••••••••${token.slice(-4)}`;
}

export async function GET(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  const cfg = getFacebookConfig();
  return NextResponse.json({
    configured: cfg.configured,
    pageId: cfg.pageId,
    publicBaseUrl: cfg.publicBaseUrl,
    hasToken: Boolean(cfg.pageAccessToken),
    maskedToken: maskToken(cfg.pageAccessToken),
  });
}

export async function POST(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = saveConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Facebook Page ID is required." },
        { status: 400 }
      );
    }
    const existing = getFacebookConfig();
    if (!parsed.data.pageAccessToken?.trim() && !existing.pageAccessToken) {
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
      maskedToken: maskToken(saved.pageAccessToken),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save Facebook settings" },
      { status: 500 }
    );
  }
}
