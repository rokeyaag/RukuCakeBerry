import { NextRequest, NextResponse } from "next/server";
import {
  getOwnerSessionFromRequest,
  isUsingStarterPassword,
} from "@/server/auth";

export async function GET(request: NextRequest) {
  const session = getOwnerSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ authenticated: false });
  }
  return NextResponse.json({
    authenticated: true,
    username: session.username,
    role: session.role,
    usingDefaultPassword: isUsingStarterPassword(),
  });
}
