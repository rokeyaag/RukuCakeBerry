import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getAdminSecurityOverview,
  requireOwnerSession,
  rotateInviteCode,
  rotateUserRecoveryCode,
} from "@/server/auth";

const actionSchema = z.object({
  action: z.enum(["rotate_invite", "rotate_recovery"]),
});

export async function GET(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  const overview = getAdminSecurityOverview(auth.session.username);
  return NextResponse.json(overview);
}

export async function POST(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid security action" },
        { status: 400 }
      );
    }

    if (parsed.data.action === "rotate_invite") {
      const inviteCode = rotateInviteCode();
      return NextResponse.json({ inviteCode });
    }

    const rotated = rotateUserRecoveryCode(auth.session.username);
    if (!rotated.ok) {
      return NextResponse.json({ error: rotated.error }, { status: 400 });
    }
    return NextResponse.json({ recoveryCode: rotated.recoveryCode });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Security update failed" },
      { status: 500 }
    );
  }
}
