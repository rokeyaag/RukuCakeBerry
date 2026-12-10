import { BRAND_INFO, CATEGORY_LABELS, ORDER_STATUS_LABELS } from "../lib/i18n";
import type {
  AutomationLog,
  CategorySlug,
  FacebookCampaign,
  Order,
  Product,
} from "../lib/types";
import {
  createFacebookCampaign,
  insertAutomationLog,
  listProducts,
} from "./db";

function dispatchAutomationWebhook(logs: AutomationLog[]): void {
  const webhookUrl = process.env.AUTOMATION_WEBHOOK_URL?.trim();
  if (!webhookUrl || logs.length === 0) return;

  // Fire-and-forget notification for external SMS/WhatsApp/n8n/Zapier bridges
  fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      brand: BRAND_INFO.name,
      timestamp: new Date().toISOString(),
      events: logs,
    }),
    signal: AbortSignal.timeout(4000),
  }).catch(() => {});
}

export function triggerOrderCreatedAutomation(
  order: Order,
  lowStockProducts: Product[]
): AutomationLog[] {
  const logs: AutomationLog[] = [];

  // 1. Kitchen Prep Ticket
  const itemsSummary = order.items
    .map((item) => `${item.quantity}x ${item.nameEn} (${item.nameBn})`)
    .join(", ");

  logs.push(
    insertAutomationLog({
      eventType: "order_created",
      title: `Kitchen Ticket ${order.orderCode} • ${order.items.length} item(s)`,
      channel: "kitchen",
      payload: {
        orderCode: order.orderCode,
        customerName: order.customerName,
        area: order.area,
        itemsSummary,
        notes: order.notes ?? "",
        paymentMethod: order.paymentMethod,
        totalBdt: order.totalBdt,
      },
    })
  );

  // 2. Customer SMS / WhatsApp / Messenger COD Confirmation Draft
    const smsBn = `RukuCakeBerry (${BRAND_INFO.sloganBn}): ধন্যবাদ ${order.customerName}! আপনার অর্ডার ${order.orderCode} নিশ্চিত হয়েছে। মোট: ৳${order.totalBdt} (ক্যাশ অন ডেলিভারি)।`;
  const smsEn = `RukuCakeBerry: Thank you ${order.customerName}! Order ${order.orderCode} received. Total: BDT ${order.totalBdt} (Cash on Delivery).`;

  logs.push(
    insertAutomationLog({
      eventType: "order_created",
      title: `COD Confirmation Ready (${order.phone})`,
      channel: "whatsapp_sms",
      payload: {
        orderCode: order.orderCode,
        phone: order.phone,
        sourceChannel: order.sourceChannel,
        utmCampaign: order.utmCampaign ?? null,
        messageBn: smsBn,
        messageEn: smsEn,
      },
    })
  );

  // 3. Low Stock Alerts
  for (const product of lowStockProducts) {
    logs.push(
      insertAutomationLog({
        eventType: "low_stock_alert",
        title: `Low Stock Alert: ${product.nameEn} (${product.stock} left)`,
        channel: "inventory",
        payload: {
          productId: product.id,
          nameBn: product.nameBn,
          nameEn: product.nameEn,
          remainingStock: product.stock,
        },
      })
    );
  }

  dispatchAutomationWebhook(logs);
  return logs;
}

export function triggerOrderStatusAutomation(order: Order): AutomationLog {
  const label = ORDER_STATUS_LABELS[order.status];
  const log = insertAutomationLog({
    eventType: "order_status_changed",
    title: `Order ${order.orderCode} -> ${label.en}`,
    channel: "whatsapp_sms",
    payload: {
      orderCode: order.orderCode,
      phone: order.phone,
      status: order.status,
      messageBn: `RukuCakeBerry আপডেট: আপনার অর্ডার ${order.orderCode} এখন "${label.bn}" পর্যায়ে আছে।`,
      messageEn: `RukuCakeBerry update: Your order ${order.orderCode} is now "${label.en}".`,
    },
  });
  dispatchAutomationWebhook([log]);
  return log;
}

export function generateAndSaveFacebookCampaign(input: {
  targetCategory: CategorySlug | "all";
  budgetPerDayBdt?: number;
  highlightProductId?: string;
}): { campaign: FacebookCampaign; log: AutomationLog } {
  const products = listProducts({
    category: input.targetCategory === "all" ? undefined : input.targetCategory,
  });
  const heroProduct =
    products.find((p) => p.id === input.highlightProductId) ??
    products.find((p) => p.isFeatured) ??
    products[0];

  const categoryInfo = CATEGORY_LABELS[input.targetCategory];
  const slugBase =
    input.targetCategory === "all" ? "rukucakeberry-menu" : input.targetCategory;
  const campaignSlug = `${slugBase}-${Date.now().toString().slice(-5)}`;
  const ctaUrl = `/?utm_source=facebook&utm_medium=boost&utm_campaign=${campaignSlug}&category=${input.targetCategory}`;

  const heroLineBn = heroProduct
    ? `আজকের স্পেশাল: ${heroProduct.nameBn} মাত্র ৳${heroProduct.priceBdt}!`
    : "আজই আমাদের ৩১টি ফ্রেশ আইটেম দেখুন!";
  const heroLineEn = heroProduct
    ? `Featured today: ${heroProduct.nameEn} at ৳${heroProduct.priceBdt}!`
    : "Explore all 31 freshly crafted items today!";

  const captionBn = `🎂 ${BRAND_INFO.name} — "${BRAND_INFO.sloganBn}"\n${categoryInfo.bn} কালেকশন এখন সরাসরি অর্ডার করুন!\n${heroLineBn}\n✅ রোকেয়া বেগমের তত্ত্বাবধানে শতভাগ হাইজেনিক ও ঘরোয়া স্বাদ\n✅ ক্যাশ অন ডেলিভারি (COD) সুবিধা\n👇 অর্ডার করতে লিংকে ক্লিক করুন:\n${ctaUrl}`;

  const captionEn = `🎂 ${BRAND_INFO.name} — "${BRAND_INFO.sloganBanglish}" (${BRAND_INFO.sloganEn})\nFresh ${categoryInfo.en} crafted with care by ${BRAND_INFO.ownerEn}!\n${heroLineEn}\n✅ Cash on Delivery (COD) available\n👇 Tap to order directly from our web store:\n${ctaUrl}`;

  const hashtags =
    "#RukuCakeBerry #ProtitiKamoreMistyValobasa #RokeyaBegum #WinterCakeBD #Singara #Somocha #HomemadeFoodBD";

  const campaign = createFacebookCampaign({
    title: `${categoryInfo.en} Boost (${heroProduct?.nameEn ?? "Showcase"})`,
    campaignSlug,
    targetCategory: input.targetCategory,
    captionBn,
    captionEn,
    hashtags,
    ctaUrl,
    budgetPerDayBdt: input.budgetPerDayBdt ?? 400,
  });

  const log = insertAutomationLog({
    eventType: "facebook_post_generated",
    title: `FB Campaign Ready: ${campaign.title}`,
    channel: "facebook_page",
    payload: {
      campaignId: campaign.id,
      campaignSlug: campaign.campaignSlug,
      ctaUrl: campaign.ctaUrl,
      budgetPerDayBdt: campaign.budgetPerDayBdt,
    },
  });

  return { campaign, log };
}

export function buildFacebookCatalogFeed(baseUrl: string) {
  const products = listProducts();
  return {
    brand: BRAND_INFO.name,
    owner: BRAND_INFO.ownerEn,
    slogan: BRAND_INFO.sloganBn,
    totalItems: products.length,
    generatedAt: new Date().toISOString(),
    items: products.map((p) => ({
      id: p.id,
      title: `${p.nameEn} (${p.nameBn})`,
      description: `${p.descriptionEn} | ${p.descriptionBn}`,
      availability: p.stock > 0 ? "in stock" : "out of stock",
      condition: "new",
      price: `${p.priceBdt} BDT`,
      link: `${baseUrl}/?utm_source=facebook&utm_medium=catalog&utm_campaign=fb-shop&product=${p.id}`,
      brand: BRAND_INFO.name,
      category: p.category,
      isWinterSpecial: p.isWinterSpecial,
    })),
  };
}
