import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runCakeBerryAgent } from "@/server/agent";

const chatSchema = z.object({
  message: z.string().min(1).max(1000),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a message for RukuCakeBerry AI." },
        { status: 400 }
      );
    }

    const result = await runCakeBerryAgent(parsed.data.message);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Agent error" },
      { status: 500 }
    );
  }
}
