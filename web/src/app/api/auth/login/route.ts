import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachOwnerSessionCookie, verifyOwnerCredentials } from "@/server/auth";

const loginSchema = z.object({
  username: z.string().min(1).max(80),
  password: z.string().min(1).max(200),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "ইউজারনেম এবং পাসওয়ার্ড উভয়ই লিখুন।" },
        { status: 400 }
      );
    }

    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";

    const result = verifyOwnerCredentials({
      username: parsed.data.username,
      password: parsed.data.password,
      clientKey: `${clientIp}:${parsed.data.username.trim().toLowerCase()}`,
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

    if (result.requiresTwoStep && result.challengeToken) {
      return NextResponse.json({
        ok: true,
        requiresTwoStep: true,
        username: result.username,
        challengeToken: result.challengeToken,
      });
    }

    const response = NextResponse.json({
      ok: true,
      requiresTwoStep: false,
      username: result.username,
      usingDefaultPassword: result.usingDefaultPassword,
    });
    return attachOwnerSessionCookie(response, result.username, request);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
