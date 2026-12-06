import { NextResponse } from "next/server";
import { clearOwnerSessionCookie } from "@/server/auth";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  return clearOwnerSessionCookie(response);
}
