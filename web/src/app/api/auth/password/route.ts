import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  attachOwnerSessionCookie,
  requireOwnerSession,
  updateOwnerCredentials,
} from "@/server/auth";

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newUsername: z.string().min(3).max(60).optional(),
  newPassword: z.string().min(6).max(200),
});

export async function POST(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = passwordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "বর্তমান পাসওয়ার্ড ও কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড দিন।" },
        { status: 400 }
      );
    }

    const updated = updateOwnerCredentials({
      currentUsername: auth.session.username,
      ...parsed.data,
    });
    if (!updated.ok) {
      return NextResponse.json({ error: updated.error }, { status: 400 });
    }

    const response = NextResponse.json({
      ok: true,
      username: updated.username,
      usingDefaultPassword: false,
    });
    return attachOwnerSessionCookie(response, updated.username, request);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update password" },
      { status: 500 }
    );
  }
}
