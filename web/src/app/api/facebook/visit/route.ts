import { NextRequest, NextResponse } from "next/server";
import { insertAutomationLog, trackFacebookVisit } from "@/server/db";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      utmCampaign?: string;
      utmMedium?: string;
    };
    trackFacebookVisit(body.utmCampaign);
    insertAutomationLog({
      eventType: "facebook_visit_tracked",
      title: `Facebook visitor arrived (${body.utmCampaign ?? "page-link"})`,
      channel: "analytics",
      payload: {
        utmCampaign: body.utmCampaign ?? "direct-fb",
        utmMedium: body.utmMedium ?? "social",
      },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
