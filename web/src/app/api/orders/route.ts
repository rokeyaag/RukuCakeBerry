import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getOwnerSessionFromRequest,
  requireOwnerSession,
} from "@/server/auth";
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

function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 5) return "•••••";
  return `${clean.slice(0, 3)}••••${clean.slice(-3)}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  const isOwner = Boolean(getOwnerSessionFromRequest(request));

  if (!isOwner) {
    if (query.length < 3) {
      return NextResponse.json(
        { error: "Owner authentication required", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }
    const matched = listOrders(query).map((ord) => ({
      ...ord,
      phone: maskPhone(ord.phone),
      address: `${ord.area} (Verified)`,
    }));
    return NextResponse.json({ orders: matched, count: matched.length });
  }

  const orders = listOrders(query || undefined);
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
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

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
