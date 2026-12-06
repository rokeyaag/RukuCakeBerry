import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/server/auth";
import { generateAndSaveFacebookCampaign } from "@/server/automation";
import {
  insertAutomationLog,
  listAutomationLogs,
  listFacebookCampaigns,
  listOrders,
  listProducts,
} from "@/server/db";

const createCampaignSchema = z.object({
  action: z.enum(["generate_fb_campaign", "run_daily_digest"]).default("generate_fb_campaign"),
  targetCategory: z
    .enum([
      "all",
      "winter-cakes",
      "signature-cakes",
      "pastry",
      "singara-somocha",
      "food-processing",
    ])
    .optional(),
  budgetPerDayBdt: z.number().int().min(100).max(50000).optional(),
  highlightProductId: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  const logs = listAutomationLogs(40);
  const campaigns = listFacebookCampaigns();
  const orders = listOrders();
  const products = listProducts({ includeInactive: true });

  const totalRevenueBdt = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.totalBdt, 0);
  const facebookOrders = orders.filter(
    (o) => o.sourceChannel === "facebook" || o.utmSource?.toLowerCase() === "facebook"
  ).length;
  const lowStockCount = products.filter((p) => p.stock <= 5).length;

  return NextResponse.json({
    logs,
    campaigns,
    metrics: {
      totalOrders: orders.length,
      totalRevenueBdt,
      facebookOrders,
      lowStockCount,
      totalProducts: products.length,
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const body = await request.json();
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid automation request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.action === "run_daily_digest") {
      const orders = listOrders();
      const lowStock = listProducts().filter((p) => p.stock <= 5);
      const log = insertAutomationLog({
        eventType: "daily_promo_digest",
        title: `Daily Digest Sent to Rokeya Begum (${orders.length} orders, ${lowStock.length} low stock)`,
        channel: "whatsapp_sms",
        payload: {
          ordersCount: orders.length,
          lowStockItems: lowStock.map((p) => p.nameEn),
        },
      });
      return NextResponse.json({ log });
    }

    const result = generateAndSaveFacebookCampaign({
      targetCategory: parsed.data.targetCategory ?? "winter-cakes",
      budgetPerDayBdt: parsed.data.budgetPerDayBdt ?? 400,
      highlightProductId: parsed.data.highlightProductId,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Automation execution failed" },
      { status: 500 }
    );
  }
}
