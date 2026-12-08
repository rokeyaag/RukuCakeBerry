import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachOwnerSessionCookie, verifyTwoStepPin } from "@/server/auth";

const verifySchema = z.object({
  challengeToken: z.string().min(10),
  pin: z.string().regex(/^\d{8}$/, "৮ সংখ্যার (0-9) পিন দিন"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "২য়-ধাপের নিরাপত্তা কোড অবশ্যই ঠিক ৮ সংখ্যার (0-9) হতে হবে।" },
        { status: 400 }
      );
    }

    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";

    const result = verifyTwoStepPin({
      challengeToken: parsed.data.challengeToken,
      pin: parsed.data.pin,
      clientKey: clientIp,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          retryAfterSeconds: result.retryAfterSeconds,
          remainingAttempts: result.remainingAttempts,
        },
        { status: result.status }
      );
    }

    const response = NextResponse.json({
      ok: true,
      username: result.username,
      usingDefaultPassword: result.usingDefaultPassword,
      usingDefaultPin: result.usingDefaultPin,
    });
    return attachOwnerSessionCookie(response, result.username, request);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "2-step verification failed" },
      { status: 500 }
    );
  }
}
