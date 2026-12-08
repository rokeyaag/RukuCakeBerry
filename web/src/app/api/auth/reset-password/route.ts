import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resetOwnerPassword } from "@/server/auth";

const resetSchema = z.object({
  username: z.string().min(1).max(80),
  recoveryCode: z.string().min(4).max(120),
  newPassword: z.string().min(6).max(200),
  newPin: z
    .string()
    .regex(/^\d{8}$/)
    .optional()
    .or(z.literal("")),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "ইউজারনেম, রিকভারি কোড এবং কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড দিন।",
        },
        { status: 400 }
      );
    }

    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "local";

    const result = resetOwnerPassword({
      username: parsed.data.username,
      recoveryCode: parsed.data.recoveryCode,
      newPassword: parsed.data.newPassword,
      newPin: parsed.data.newPin || undefined,
      clientKey: clientIp,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      ok: true,
      username: result.username,
      nextRecoveryCode: result.nextRecoveryCode,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Password reset failed" },
      { status: 500 }
    );
  }
}
