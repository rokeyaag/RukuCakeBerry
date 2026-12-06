import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  triggerOrderCreatedAutomation,
  triggerOrderStatusAutomation,
} from "@/server/automation";
import { createOrder, listOrders, updateOrderStatus } from "@/server/db";

const createOrderSchema = z.object({
  customerName: z.string().min(2),
  phone: z.string().min(6),
  address: z.string().min(4),
  area: z.string().min(2),
  notes: z.string().optional(),
  sourceChannel: z.enum(["web", "mobile", "facebook", "agent"]).optional(),
  utmSource: z.string().optional(),
  utmMedium: z.string().optional(),
  utmCampaign: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        customNote: z.string().optional(),
      })
    )
    .min(1),
});

const updateStatusSchema = z.object({
  idOrCode: z.string().min(1),
  status: z.enum([
    "pending",
    "confirmed",
    "preparing",
    "out_for_delivery",
    "delivered",
    "cancelled",
  ]),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? undefined;
  const orders = listOrders(query);
  return NextResponse.json({ orders, count: orders.length });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { order, lowStockProducts } = createOrder(parsed.data);
    const automationLogs = triggerOrderCreatedAutomation(order, lowStockProducts);

    return NextResponse.json(
      {
        order,
        automationLogs,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not place order" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid status update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = updateOrderStatus(parsed.data.idOrCode, parsed.data.status);
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const automationLog = triggerOrderStatusAutomation(updated);
    return NextResponse.json({ order: updated, automationLog });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update order" },
      { status: 500 }
    );
  }
}
