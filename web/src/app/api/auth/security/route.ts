import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getAdminSecurityOverview,
  requireOwnerSession,
  rotateUserRecoveryCode,
  updateTwoStepPin,
} from "@/server/auth";

const actionSchema = z.object({
  action: z.enum(["rotate_recovery", "update_two_step_pin"]),
  currentPassword: z.string().optional(),
  newPin: z.string().optional(),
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

    if (parsed.data.action === "update_two_step_pin") {
      const updatedPin = updateTwoStepPin({
        username: auth.session.username,
        currentPassword: parsed.data.currentPassword ?? "",
        newPin: parsed.data.newPin ?? "",
      });
      if (!updatedPin.ok) {
        return NextResponse.json({ error: updatedPin.error }, { status: 400 });
      }
      return NextResponse.json({ ok: true, username: updatedPin.username });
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
