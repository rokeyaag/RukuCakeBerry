import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runCakeBerryAgent } from "@/server/agent";

const historyTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().min(1).max(2000),
});

const orderDraftSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string().min(1),
      nameBn: z.string(),
      nameEn: z.string(),
      quantity: z.number().int().min(1).max(50),
      unitPriceBdt: z.number().nonnegative(),
    })
  ),
  customerName: z.string().optional(),
  phone: z.string().optional(),
  area: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  missingFields: z.array(z.enum(["customerName", "phone", "area", "address"])),
  estimatedSubtotalBdt: z.number().nonnegative(),
});

const chatSchema = z.object({
  message: z.string().min(1).max(1000),
  history: z.array(historyTurnSchema).max(20).optional(),
  pendingOrderDraft: orderDraftSchema.nullable().optional(),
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

    const result = await runCakeBerryAgent(parsed.data.message, {
      history: parsed.data.history,
      pendingOrderDraft: parsed.data.pendingOrderDraft,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Agent error" },
      { status: 500 }
    );
  }
}
