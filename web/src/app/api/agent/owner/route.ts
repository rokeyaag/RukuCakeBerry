import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runOwnerCopilotAgent } from "@/server/agent";
import { requireOwnerSession } from "@/server/auth";

const ownerChatSchema = z.object({
  message: z.string().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().min(1).max(2000),
      })
    )
    .max(20)
    .optional(),
});

export async function POST(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = ownerChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a question for the Owner Operations Copilot." },
        { status: 400 }
      );
    }

    const result = await runOwnerCopilotAgent(
      parsed.data.message,
      parsed.data.history ?? []
    );
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Owner Copilot error" },
      { status: 500 }
    );
  }
}
