import { NextRequest, NextResponse } from "next/server";
import { buildFacebookCatalogFeed } from "@/server/automation";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const feed = buildFacebookCatalogFeed(origin);
  return NextResponse.json(feed);
}
