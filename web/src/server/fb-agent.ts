import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { BRAND_INFO, CATEGORY_LABELS } from "../lib/i18n";
import type {
  AgentToolTrace,
  FacebookAutoPostResult,
  Product,
} from "../lib/types";
import {
  createFacebookCampaign,
  getFacebookConfig,
  insertAutomationLog,
} from "./db";

type ToneMode = "warm" | "offer" | "urgent";

function composeBilingualProductPost(
  product: Product,
  utmUrl: string,
  tone: ToneMode
): { captionBn: string; captionEn: string; hashtags: string } {
  const catLabel = CATEGORY_LABELS[product.category];
  const winterHookBn = product.isWinterSpecial ? "❄️ শীতের নতুন স্পেশাল! " : "✨ নতুন আইটেম! ";
  const winterHookEn = product.isWinterSpecial ? "❄️ Winter Special Arrival! " : "✨ Fresh New Arrival! ";

  const toneLineBn =
    tone === "offer"
      ? "🔥 আজই অর্ডার করলে ১,২০০৳+ অর্ডারে পাচ্ছেন ফ্রি হোম ডেলিভারি!"
      : tone === "urgent"
      ? `⏰ সীমিত স্টক (${product.stock}টি বাকি) — এখনই ইনবক্স বা ওয়েবসাইট থেকে অর্ডার করুন!`
      : `💖 রোকেয়া বেগমের যত্নে শতভাগ ঘরোয়া ও হাইজেনিক স্বাদ — ${BRAND_INFO.sloganBn}!`;

  const toneLineEn =
    tone === "offer"
      ? "🔥 Order today and enjoy FREE delivery on orders over ৳1,200!"
      : tone === "urgent"
      ? `⏰ Limited fresh batch (${product.stock} left) — order now before it sells out!`
      : `💖 Handcrafted with care by ${BRAND_INFO.ownerEn} — ${BRAND_INFO.sloganBanglish}!`;

  const captionBn = [
    `🎂 ${BRAND_INFO.name} — ${winterHookBn}`,
    `📌 ${product.nameBn} (${product.unitLabelBn})`,
    `📝 ${product.descriptionBn}`,
    `💰 মূল্য: মাত্র ৳${product.priceBdt}`,
    toneLineBn,
    `✅ ক্যাশ অন ডেলিভারি (COD) সুবিধা`,
    `👇 সরাসরি ওয়েবসাইট থেকে অর্ডার করতে লিংকে ক্লিক করুন:`,
    utmUrl,
  ].join("\n");

  const captionEn = [
    `🎂 ${BRAND_INFO.name} — ${winterHookEn}`,
    `📌 ${product.nameEn} (${product.unitLabelEn}) — ${catLabel.en}`,
    `📝 ${product.descriptionEn}`,
    `💰 Price: ৳${product.priceBdt}`,
    toneLineEn,
    `✅ Cash on Delivery (COD) available`,
    `👇 Order directly from our website:`,
    utmUrl,
  ].join("\n");

  const hashtags = [
    "#RukuCakeBerry",
    "#ProtitiKamoreMistyValobasa",
    "#RokeyaBegum",
    product.isWinterSpecial ? "#WinterSpecialBD" : "#HomemadeBakeryBD",
    `#${product.category.replace(/-/g, "")}`,
    "#CashOnDelivery",
  ].join(" ");

  return { captionBn, captionEn, hashtags };
}

async function maybePolishWithLLM(
  product: Product,
  baseBn: string
): Promise<{ captionBn: string; usedLlm: boolean }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { captionBn: baseBn, usedLlm: false };
  }
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.6,
        messages: [
          {
            role: "system",
            content:
              "You write warm, natural Bangladeshi Facebook Page bakery posts in Bengali for RukuCakeBerry (www.rukucakeberry.com) by Rokeya Begum. Keep the exact price, product name, and URL link intact.",
          },
          {
            role: "user",
            content: `Polish this Facebook post for "${product.nameBn}" (৳${product.priceBdt}) keeping the link unchanged:\n\n${baseBn}`,
          },
        ],
      }),
    });
    if (!res.ok) return { captionBn: baseBn, usedLlm: false };
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    return content ? { captionBn: content, usedLlm: true } : { captionBn: baseBn, usedLlm: false };
  } catch {
    return { captionBn: baseBn, usedLlm: false };
  }
}

export async function runProductFacebookAgent(
  product: Product,
  options?: { tone?: ToneMode; budgetPerDayBdt?: number }
): Promise<FacebookAutoPostResult> {
  const toolsUsed: AgentToolTrace[] = [];
  const tone: ToneMode = options?.tone ?? "warm";
  const fbConfig = getFacebookConfig();

  // Tool 1: Build tracked UTM landing link pointing directly to this product
  const campaignSlug = `auto-${product.slug}-${Date.now().toString().slice(-4)}`.slice(0, 60);
  const relativeUtm = `/?utm_source=facebook&utm_medium=auto_product_post&utm_campaign=${campaignSlug}&category=${product.category}&product=${product.id}`;
  const fullOrderUrl = `${fbConfig.publicBaseUrl.replace(/\/$/, "")}${relativeUtm}`;

  toolsUsed.push({
    tool: "buildTrackedOrderLink",
    summary: `Generated UTM link for ${product.nameEn}`,
  });

  // Tool 2: Agentic AI Copywriter
  const composed = composeBilingualProductPost(product, fullOrderUrl, tone);
  const polished = await maybePolishWithLLM(product, composed.captionBn);
  const finalCaptionBn = polished.captionBn;

  toolsUsed.push({
    tool: "composeProductFacebookPost",
    summary: polished.usedLlm
      ? "Composed & LLM-polished bilingual FB post"
      : `Composed ${tone} bilingual FB post + hashtags`,
  });

  // Tool 3: Save Campaign for Click & Order Attribution
  const campaign = createFacebookCampaign({
    title: `Auto Post: ${product.nameEn}`,
    campaignSlug,
    targetCategory: product.category,
    captionBn: finalCaptionBn,
    captionEn: composed.captionEn,
    hashtags: composed.hashtags,
    ctaUrl: relativeUtm,
    budgetPerDayBdt: options?.budgetPerDayBdt ?? 350,
  });

  toolsUsed.push({
    tool: "registerCampaignAttribution",
    summary: `Saved campaign ${campaign.campaignSlug} for click/COD tracking`,
  });

  // Tool 4: Publish directly to Facebook Graph API (if Page ID & Token are configured)
  if (!fbConfig.configured) {
    insertAutomationLog({
      eventType: "facebook_post_generated",
      title: `AI FB Post Ready (Preview Mode): ${product.nameEn}`,
      channel: "facebook_page",
      status: "queued",
      payload: {
        productId: product.id,
        campaignSlug: campaign.campaignSlug,
        utmUrl: relativeUtm,
        note: "Add Facebook Page ID & Token in /admin to publish directly to Facebook Graph API.",
      },
    });

    toolsUsed.push({
      tool: "publishToFacebookGraphApi",
      summary: "Queued in Preview Mode (connect FB Page ID & Token to publish live)",
    });

    return {
      publishedLive: false,
      mode: "preview_queued",
      campaign,
      captionBn: finalCaptionBn,
      captionEn: composed.captionEn,
      utmUrl: relativeUtm,
      toolsUsed,
    };
  }

  // Attempt live Graph API photo post (POST /{page-id}/photos with binary file upload)
  try {
    const fullMessage = `${finalCaptionBn}\n\n${composed.hashtags}`;
    const localImgPath = product.imageUrl
      ? path.join(process.cwd(), "public", product.imageUrl.replace(/^\//, ""))
      : null;

    let graphRes: Response;
    if (localImgPath && existsSync(localImgPath)) {
      const form = new FormData();
      const bytes = readFileSync(localImgPath);
      form.append("source", new Blob([bytes], { type: "image/jpeg" }), path.basename(localImgPath));
      form.append("message", fullMessage);
      form.append("access_token", fbConfig.pageAccessToken);
      graphRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(fbConfig.pageId)}/photos`,
        { method: "POST", body: form }
      );
    } else {
      const params = new URLSearchParams({
        message: fullMessage,
        link: fullOrderUrl,
        access_token: fbConfig.pageAccessToken,
      });
      graphRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(fbConfig.pageId)}/feed`,
        { method: "POST", body: params }
      );
    }

    const graphJson = (await graphRes.json()) as {
      id?: string;
      post_id?: string;
      error?: { message?: string };
    };

    if (!graphRes.ok || graphJson.error) {
      const errMsg = graphJson.error?.message ?? `HTTP ${graphRes.status}`;
      insertAutomationLog({
        eventType: "facebook_post_generated",
        title: `FB Graph API Error (${product.nameEn}): ${errMsg}`,
        channel: "facebook_page",
        status: "queued",
        payload: { productId: product.id, error: errMsg },
      });
      toolsUsed.push({
        tool: "publishToFacebookGraphApi",
        summary: `Graph API returned error: ${errMsg}`,
      });
      return {
        publishedLive: false,
        mode: "preview_queued",
        errorMessage: errMsg,
        campaign,
        captionBn: finalCaptionBn,
        captionEn: composed.captionEn,
        utmUrl: relativeUtm,
        toolsUsed,
      };
    }

    const fbPostId = graphJson.post_id ?? graphJson.id;
    insertAutomationLog({
      eventType: "facebook_post_generated",
      title: `Live FB Post Published: ${product.nameEn} (${fbPostId})`,
      channel: "facebook_page",
      status: "executed",
      payload: {
        productId: product.id,
        facebookPostId: fbPostId,
        campaignSlug: campaign.campaignSlug,
      },
    });
    toolsUsed.push({
      tool: "publishToFacebookGraphApi",
      summary: `Published live to Facebook Page (${fbPostId})`,
    });

    return {
      publishedLive: true,
      mode: "live_graph_api",
      facebookPostId: fbPostId,
      campaign,
      captionBn: finalCaptionBn,
      captionEn: composed.captionEn,
      utmUrl: relativeUtm,
      toolsUsed,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    toolsUsed.push({
      tool: "publishToFacebookGraphApi",
      summary: `Publish failed: ${msg}`,
    });
    return {
      publishedLive: false,
      mode: "preview_queued",
      errorMessage: msg,
      campaign,
      captionBn: finalCaptionBn,
      captionEn: composed.captionEn,
      utmUrl: relativeUtm,
      toolsUsed,
    };
  }
}
