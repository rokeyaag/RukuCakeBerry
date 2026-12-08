import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { attachOwnerSessionCookie, registerOwnerUser } from "@/server/auth";

const registerSchema = z.object({
  fullName: z.string().min(2).max(80),
  username: z.string().min(3).max(32),
  contact: z.string().max(80).optional(),
  password: z.string().min(6).max(200),
  pin: z.string().regex(/^\d{8}$/, "ঠিক ৮ সংখ্যার ২য়-ধাপ পিন দিন"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "নাম, ৩+ অক্ষরের ইউজারনেম, ৬+ অক্ষরের পাসওয়ার্ড এবং ঠিক ৮ সংখ্যার পিন দিন।",
        },
        { status: 400 }
      );
    }

    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";

    const result = registerOwnerUser({
      fullName: parsed.data.fullName,
      username: parsed.data.username,
      contact: parsed.data.contact,
      password: parsed.data.password,
      pin: parsed.data.pin,
      clientKey: clientIp,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const response = NextResponse.json(
      {
        ok: true,
        user: result.user,
        recoveryCode: result.recoveryCode,
      },
      { status: 201 }
    );
    return attachOwnerSessionCookie(response, result.user.username, request);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
