import { BRAND_INFO } from "../lib/i18n";
import type {
  AgentChatHistoryTurn,
  AgentChatResponse,
  AgentOrderDraft,
  AgentOwnerInsights,
  AgentStepTrace,
  AgentToolTrace,
  Order,
  Product,
} from "../lib/types";
import {
  generateAndSaveFacebookCampaign,
  triggerOrderCreatedAutomation,
} from "./automation";
import {
  createOrder,
  getOrderByCodeOrId,
  insertAutomationLog,
  listFacebookCampaigns,
  listOrders,
  listProducts,
} from "./db";

export interface RunAgentOptions {
  history?: AgentChatHistoryTurn[];
  pendingOrderDraft?: AgentOrderDraft | null;
}

const KNOWN_AREAS = [
  "Dhanmondi",
  "Uttara",
  "Mirpur",
  "Gulshan",
  "Banani",
  "Mohammadpur",
  "Motijheel",
  "Badda",
  "Bashundhara",
  "Khilgaon",
  "Rampura",
  "Malibagh",
  "Wari",
  "Farmgate",
  "Lalmatia",
  "Shyamoli",
  "Baridhara",
  "Dhaka",
  "ধানমন্ডি",
  "উত্তরা",
  "মিরপুর",
  "গুলশান",
  "বনানী",
  "মোহাম্মদপুর",
  "মতিঝিল",
  "বাড্ডা",
  "বসুন্ধরা",
  "খিলগাঁও",
  "রামপুরা",
  "মালিবাগ",
  "ওয়ারী",
  "ওয়ারী",
  "ফার্মগেট",
  "ঢাকা",
];

function normalizeText(input: string): string {
  return input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function maskPhone(phone: string): string {
  const clean = phone.trim();
  if (clean.length <= 5) return "•••••";
  return `${clean.slice(0, 3)}••••${clean.slice(-3)}`;
}

function searchCatalogTool(query: string): {
  products: Product[];
  trace: AgentToolTrace;
} {
  const norm = normalizeText(query);
  const all = listProducts();

  const keywordMap: Array<{ terms: string[]; filter: (p: Product) => boolean }> = [
    {
      terms: [
        "winter",
        "siter",
        "sheet",
        "শীত",
        "খেজুর",
        "গুড়",
        "gur",
        "nolen",
        "lobongo",
        "lotika",
        "pitha",
        "পিঠা",
        "লবঙ্গ",
      ],
      filter: (p) => p.isWinterSpecial || p.category === "winter-cakes",
    },
    {
      terms: [
        "pastry",
        "pasty",
        "পেস্ট্রি",
        "jar",
        "pudding",
        "মৌস",
        "ব্রাউনি",
        "donut",
        "ডোনাট",
        "pound",
        "পাউন্ড",
      ],
      filter: (p) => p.category === "pastry",
    },
    {
      terms: ["singara", "shingara", "সিঙ্গারা", "kolija", "কলিজা", "aloo"],
      filter: (p) => p.id === "cb-19" || p.id === "cb-20" || p.id === "cb-26",
    },
    {
      terms: ["somocha", "samosa", "সমুচা", "roll", "patties", "রোল", "প্যাটিস", "snack"],
      filter: (p) => p.category === "singara-somocha",
    },
    {
      terms: [
        "food processing",
        "achar",
        "pickle",
        "rusk",
        "frozen",
        "ফ্রোজেন",
        "আচার",
        "রাস্ক",
        "tea",
        "চা",
      ],
      filter: (p) => p.category === "food-processing",
    },
    {
      terms: ["chocolate", "চকলেট", "velvet", "ভেলভেট", "birthday", "বার্থডে", "custom", "কাস্টম"],
      filter: (p) =>
        p.tags.some((t) => ["chocolate", "red velvet", "custom", "birthday"].includes(t)) ||
        p.category === "signature-cakes",
    },
  ];

  const matched = new Map<string, Product>();
  for (const rule of keywordMap) {
    if (rule.terms.some((t) => norm.includes(t))) {
      for (const p of all.filter(rule.filter)) {
        matched.set(p.id, p);
      }
    }
  }

  // Fallback token match across all product names & descriptions
  if (matched.size === 0) {
    const tokens = norm.split(" ").filter((t) => t.length >= 2);
    for (const p of all) {
      const hay = `${p.nameEn} ${p.nameBn} ${p.descriptionEn} ${p.tags.join(" ")}`.toLowerCase();
      if (tokens.some((tok) => hay.includes(tok))) {
        matched.set(p.id, p);
      }
    }
  }

  const results = Array.from(matched.values()).slice(0, 6);
  return {
    products: results,
    trace: {
      tool: "searchCatalog",
      summary: `Matched ${results.length} item(s) from ${all.length} RukuCakeBerry items`,
    },
  };
}

function quoteCustomCakeTool(message: string): {
  quote?: AgentChatResponse["customCakeQuote"];
  trace?: AgentToolTrace;
} {
  const norm = normalizeText(message);
  const hasPound = norm.match(/(\d+(?:\.\d+)?)\s*(pound|paond|lb|পাউন্ড)/);
  const asksCustom =
    hasPound ||
    norm.includes("custom") ||
    norm.includes("কাস্টম") ||
    norm.includes("birthday") ||
    norm.includes("বার্থডে") ||
    norm.includes("জন্মদিন") ||
    norm.includes("anniversary");

  if (!asksCustom) return {};

  const weightPound = hasPound ? Math.max(1, Math.min(10, Number(hasPound[1]))) : 1.5;
  let flavor = "Vanilla / Buttercream";
  let ratePerPound = 750;

  if (norm.includes("chocolate") || norm.includes("চকলেট") || norm.includes("truffle")) {
    flavor = "Belgian Dark Chocolate";
    ratePerPound = 900;
  } else if (norm.includes("red velvet") || norm.includes("ভেলভেট")) {
    flavor = "Red Velvet Cream Cheese";
    ratePerPound = 880;
  } else if (
    norm.includes("gur") ||
    norm.includes("গুড়") ||
    norm.includes("winter") ||
    norm.includes("শীত")
  ) {
    flavor = "Winter Khejur Gur Special";
    ratePerPound = 780;
  }

  const estimatedPriceBdt = Math.round(weightPound * ratePerPound);
  const prepHours = weightPound >= 3 ? 6 : 3;

  return {
    quote: {
      flavor,
      weightPound,
      estimatedPriceBdt,
      prepHours,
      message: "Custom cake note included free",
    },
    trace: {
      tool: "quoteCustomCake",
      summary: `${weightPound}lb ${flavor} ≈ ৳${estimatedPriceBdt}`,
    },
  };
}

function curateComboTool(message: string): {
  products: Product[];
  quickCartItems: Array<{ productId: string; quantity: number }>;
  trace?: AgentToolTrace;
} {
  const norm = normalizeText(message);
  const wantsCombo =
    norm.includes("combo") ||
    norm.includes("কম্বো") ||
    norm.includes("party") ||
    norm.includes("পার্টি") ||
    norm.includes("suggest") ||
    norm.includes("সাজেস্ট") ||
    norm.includes("budget") ||
    norm.includes("বাজেট");

  if (!wantsCombo) {
    return { products: [], quickCartItems: [] };
  }

  const budgetMatch = norm.match(/(\d{3,4})/);
  const budget = budgetMatch ? Number(budgetMatch[1]) : 1200;
  const all = listProducts();

  const winterCake = all.find((p) => p.id === "cb-01");
  const singara = all.find((p) => p.id === "cb-19");
  const somocha = all.find((p) => p.id === "cb-21");
  const pastry = all.find((p) => p.id === "cb-13");

  const picked: Product[] = [];
  let running = 0;

  for (const item of [winterCake, pastry, singara, somocha]) {
    if (item && running + item.priceBdt <= Math.max(budget, 500)) {
      picked.push(item);
      running += item.priceBdt;
    }
  }

  if (picked.length === 0 && singara && pastry) {
    picked.push(pastry, singara);
  }

  return {
    products: picked,
    quickCartItems: picked.map((p) => ({ productId: p.id, quantity: 1 })),
    trace: {
      tool: "curateCombo",
      summary: `Curated ${picked.length} items within ~৳${budget}`,
    },
  };
}

function buildFacebookDraftTool(message: string): {
  draft?: AgentChatResponse["fbPostDraft"];
  trace?: AgentToolTrace;
} {
  const norm = normalizeText(message);
  if (
    !norm.includes("facebook") &&
    !norm.includes("fb") &&
    !norm.includes("boost") &&
    !norm.includes("post") &&
    !norm.includes("ফেসবুক") &&
    !norm.includes("পোস্ট")
  ) {
    return {};
  }

  const utmUrl = "/?utm_source=facebook&utm_medium=boost&utm_campaign=ai-winter-special";
  return {
    draft: {
      captionBn: `🍰 ${BRAND_INFO.name} — ${BRAND_INFO.sloganBn}!\nশীতের বিশেষ খেজুর গুড়ের কেক, ফ্রেশ পেস্ট্রি ও গরম মচমচে সিঙ্গারা-সমুচা এখন এক ক্লিকেই আপনার বাসায়। ক্যাশ অন ডেলিভারিতে অর্ডার করুন: ${utmUrl}`,
      captionEn: `🍰 ${BRAND_INFO.name} — ${BRAND_INFO.sloganBanglish}!\nOrder Rokeya Begum's fresh winter cakes, pastries, and hot crispy singara-somocha with Cash on Delivery: ${utmUrl}`,
      utmUrl,
    },
    trace: {
      tool: "draftFacebookPost",
      summary: "Generated bilingual Facebook boost caption + UTM link",
    },
  };
}

function toAsciiDigits(text: string): string {
  const bnDigits = "০১২৩৪৫৬৭৮৯";
  return text.replace(/[০-৯]/g, (ch) => String(bnDigits.indexOf(ch)));
}

function extractOrderItemsFromText(
  rawMessage: string,
  allProducts: Product[]
): AgentOrderDraft["items"] {
  const message = toAsciiDigits(rawMessage);
  const norm = normalizeText(message);
  const found = new Map<string, AgentOrderDraft["items"][number]>();

  const aliasMap: Array<{ terms: string[]; id: string }> = [
    { terms: ["khejur", "খেজুর", "date palm", "drip rosette"], id: "cb-01" },
    { terms: ["kolija", "কলিজা"], id: "cb-20" },
    { terms: ["aloo singara", "আলু সিঙ্গারা", "singara", "সিঙ্গারা", "shingara"], id: "cb-19" },
    { terms: ["chicken somocha", "চিকেন সমুচা", "somocha", "samosa", "সমুচা"], id: "cb-21" },
    { terms: ["beef somocha", "বিফ সমুচা"], id: "cb-22" },
    { terms: ["lobongo", "লবঙ্গ"], id: "cb-30" },
    { terms: ["pound cake", "পাউন্ড কেক"], id: "cb-29" },
    { terms: ["donut", "ডোনাট"], id: "cb-31" },
    { terms: ["red velvet", "ভেলভেট"], id: "cb-08" },
    { terms: ["brownie", "ব্রাউনি"], id: "cb-13" },
  ];

  // Match explicit product IDs (e.g. cb-01)
  const idMatches = message.match(/\bcb-\d{2}(?:-\d{4})?\b/gi) ?? [];
  for (const idMatch of idMatches) {
    const prod = allProducts.find((p) => p.id.toLowerCase() === idMatch.toLowerCase());
    if (prod && prod.stock > 0) {
      found.set(prod.id, {
        productId: prod.id,
        nameBn: prod.nameBn,
        nameEn: prod.nameEn,
        quantity: 1,
        unitPriceBdt: prod.priceBdt,
      });
    }
  }

  // Match exact product name substrings
  for (const prod of allProducts) {
    if (!prod.active || prod.stock <= 0) continue;
    const en = prod.nameEn.toLowerCase();
    const bn = prod.nameBn.toLowerCase();
    if (norm.includes(en) || message.toLowerCase().includes(bn)) {
      found.set(prod.id, {
        productId: prod.id,
        nameBn: prod.nameBn,
        nameEn: prod.nameEn,
        quantity: 1,
        unitPriceBdt: prod.priceBdt,
      });
    }
  }

  // Match common aliases + nearby quantity
  for (const alias of aliasMap) {
    for (const term of alias.terms) {
      const idx = norm.indexOf(term);
      if (idx !== -1) {
        const prod = allProducts.find((p) => p.id === alias.id && p.active && p.stock > 0);
        if (!prod) continue;
        // Look up to 16 chars before the term for a quantity like "2", "2x", "2ta", "2টি"
        const windowBefore = norm.slice(Math.max(0, idx - 16), idx);
        const qtyMatch = windowBefore.match(/(\d{1,2})\s*(?:x|pcs|pc|ta|ti|টা|টি|পিস)?\s*$/);
        const qty = qtyMatch
          ? Math.max(1, Math.min(prod.stock, Number(qtyMatch[1])))
          : 1;
        found.set(prod.id, {
          productId: prod.id,
          nameBn: prod.nameBn,
          nameEn: prod.nameEn,
          quantity: Math.min(prod.stock, qty),
          unitPriceBdt: prod.priceBdt,
        });
        break;
      }
    }
  }

  return Array.from(found.values());
}

function extractCustomerDetailsFromText(rawMessage: string): {
  customerName?: string;
  phone?: string;
  area?: string;
  address?: string;
} {
  const normalizedDigits = toAsciiDigits(rawMessage);
  const phoneMatch = normalizedDigits.match(/\b(01[3-9]\d{8})\b/);
  const phone = phoneMatch ? phoneMatch[1] : undefined;

  const nameMatch = rawMessage.match(
    /(?:name|customer|নাম)\s*[:=\-]?\s*([A-Za-z\u0980-\u09FF][A-Za-z\u0980-\u09FF\s.]{1,40}?)(?=[,\n;]|phone|ফোন|মোবাইল|area|এলাকা|address|ঠিকানা|$)/i
  );
  const customerName = nameMatch ? nameMatch[1].trim() : undefined;

  const areaMatch = rawMessage.match(
    /(?:area|location|এলাকা)\s*[:=\-]?\s*([A-Za-z\u0980-\u09FF][A-Za-z\u0980-\u09FF\s-]{1,30}?)(?=[,\n;]|address|ঠিকানা|phone|ফোন|$)/i
  );
  let area = areaMatch ? areaMatch[1].trim() : undefined;
  if (!area) {
    const lower = rawMessage.toLowerCase();
    const matchedKnown = KNOWN_AREAS.find((known) =>
      lower.includes(known.toLowerCase())
    );
    if (matchedKnown) {
      area = matchedKnown;
    }
  }

  const addrMatch = rawMessage.match(
    /(?:address|ঠিকানা)\s*[:=\-]?\s*([^\n;]{4,120})/i
  );
  const address = addrMatch ? addrMatch[1].trim() : undefined;

  return { customerName, phone, area, address };
}

function computeMissingFields(draft: {
  customerName?: string;
  phone?: string;
  area?: string;
  address?: string;
}): AgentOrderDraft["missingFields"] {
  const missing: AgentOrderDraft["missingFields"] = [];
  if (!draft.customerName || draft.customerName.trim().length < 2) {
    missing.push("customerName");
  }
  if (!draft.phone || draft.phone.trim().length < 6) {
    missing.push("phone");
  }
  if (!draft.area || draft.area.trim().length < 2) {
    missing.push("area");
  }
  if (!draft.address || draft.address.trim().length < 4) {
    missing.push("address");
  }
  return missing;
}

function buildOrderDraft(
  items: AgentOrderDraft["items"],
  details: {
    customerName?: string;
    phone?: string;
    area?: string;
    address?: string;
    notes?: string;
  }
): AgentOrderDraft {
  const estimatedSubtotalBdt = items.reduce(
    (sum, item) => sum + item.unitPriceBdt * item.quantity,
    0
  );
  return {
    items,
    customerName: details.customerName,
    phone: details.phone,
    area: details.area,
    address: details.address,
    notes: details.notes,
    missingFields: computeMissingFields(details),
    estimatedSubtotalBdt,
  };
}

function hasCheckoutIntent(norm: string, hasPendingDraft: boolean): boolean {
  if (hasPendingDraft) return true;
  const orderVerbs = [
    "অর্ডার",
    "order",
    "কিনতে",
    "কিনব",
    "নিতে চাই",
    "পাঠাও",
    "পাঠান",
    "বুক",
    "checkout",
    "kinte",
    "kinbo",
    "nibo",
    "pathao",
    "confirm",
  ];
  const isTrackingPhrase =
    norm.includes("track") ||
    norm.includes("status") ||
    norm.includes("অর্ডার কোথায়") ||
    norm.includes("কোথায়") ||
    /\bcb-\d{3,6}\b/i.test(norm);

  if (isTrackingPhrase && !orderVerbs.some((v) => v !== "order" && norm.includes(v))) {
    return false;
  }
  return orderVerbs.some((verb) => norm.includes(verb));
}

function hasTrackingIntent(message: string, norm: string): boolean {
  return (
    /\bCB-\d{3,6}\b/i.test(message) ||
    norm.includes("track") ||
    norm.includes("order status") ||
    norm.includes("অর্ডার কোথায়") ||
    norm.includes("অবস্থা কি") ||
    norm.includes("status")
  );
}

async function maybePolishSummaryWithLlm(
  userMessage: string,
  baseBn: string,
  baseEn: string
): Promise<{ replyBn: string; replyEn: string; usedLlm: boolean }> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return { replyBn: baseBn, replyEn: baseEn, usedLlm: false };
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
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'You are the Supervisor Agent for RukuCakeBerry (www.rukucakeberry.com) by Rokeya Begum. Polish the drafted Bengali and English responses warmly without altering any price, order code (CB-XXXX), stock count, or URL. Return JSON {"replyBn": "...", "replyEn": "..."}.',
          },
          {
            role: "user",
            content: `User message: ${userMessage}\nDraft BN: ${baseBn}\nDraft EN: ${baseEn}`,
          },
        ],
      }),
    });
    if (!res.ok) return { replyBn: baseBn, replyEn: baseEn, usedLlm: false };
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) return { replyBn: baseBn, replyEn: baseEn, usedLlm: false };
    const parsed = JSON.parse(raw) as { replyBn?: string; replyEn?: string };
    if (parsed.replyBn && parsed.replyEn) {
      return {
        replyBn: parsed.replyBn.trim(),
        replyEn: parsed.replyEn.trim(),
        usedLlm: true,
      };
    }
    return { replyBn: baseBn, replyEn: baseEn, usedLlm: false };
  } catch {
    return { replyBn: baseBn, replyEn: baseEn, usedLlm: false };
  }
}

export async function runCakeBerryAgent(
  message: string,
  options?: RunAgentOptions
): Promise<AgentChatResponse> {
  const toolsUsed: AgentToolTrace[] = [];
  const agentsInvolved: AgentStepTrace[] = [];
  const norm = normalizeText(message);
  const history = options?.history ?? [];
  const pendingDraft = options?.pendingOrderDraft ?? null;
  const allProducts = listProducts();

  const wantsTracking = hasTrackingIntent(message, norm);
  const wantsFacebook =
    norm.includes("facebook") ||
    norm.includes("fb") ||
    norm.includes("boost") ||
    norm.includes("post") ||
    norm.includes("ফেসবুক") ||
    norm.includes("পোস্ট");
  const wantsCheckout = hasCheckoutIntent(norm, Boolean(pendingDraft));

  // Tracked Order Specialist
  let trackedOrder: Order | null = null;
  let trackReplyBn = "";
  let trackReplyEn = "";

  if (wantsTracking) {
    const codeMatch = message.match(/CB-\d{3,6}/i);
    const phoneMatch = toAsciiDigits(message).match(/\b01[3-9]\d{8}\b/);
    const lookupKey = codeMatch
      ? codeMatch[0].toUpperCase()
      : phoneMatch
      ? phoneMatch[0]
      : "";
    const found = lookupKey ? getOrderByCodeOrId(lookupKey) : null;

    toolsUsed.push({
      tool: "checkOrderStatus",
      summary: found ? `Found ${found.orderCode} (${found.status})` : "No matching order code",
    });

    if (found) {
      trackedOrder = {
        ...found,
        phone: maskPhone(found.phone),
        address: `${found.area} (Verified)`,
      };
      trackReplyBn = `অর্ডার ${found.orderCode} পাওয়া গেছে! বর্তমান অবস্থা: "${found.status}"। মোট বিল: ৳${found.totalBdt} (COD) • এলাকা: ${found.area}।`;
      trackReplyEn = `Order ${found.orderCode} found! Current status: "${found.status}". Total: ৳${found.totalBdt} (COD) • Area: ${found.area}.`;
      agentsInvolved.push({
        agent: "order_checkout",
        roleBn: "অর্ডার ট্র্যাকিং এজেন্ট",
        roleEn: "Order Tracking Agent",
        status: "completed",
        summary: `Verified ${found.orderCode} (${found.status})`,
      });
    } else {
      trackReplyBn =
        "অর্ডার ট্র্যাক করতে আপনার অর্ডার কোড (যেমন CB-1001) বা ফোন নম্বর দিন।";
      trackReplyEn =
        "Share your order code (for example CB-1001) or phone number to check live order status.";
      agentsInvolved.push({
        agent: "order_checkout",
        roleBn: "অর্ডার ট্র্যাকিং এজেন্ট",
        roleEn: "Order Tracking Agent",
        status: "needs_info",
        summary: "Awaiting order code (e.g. CB-1001)",
      });
    }
  }

  // Conversational COD Checkout Specialist (Phase 2)
  let placedOrder: Order | null = null;
  let orderDraft: AgentOrderDraft | null = null;
  let checkoutReplyBn = "";
  let checkoutReplyEn = "";

  if (wantsCheckout) {
    const extractedItems = extractOrderItemsFromText(message, allProducts);
    let items =
      extractedItems.length > 0
        ? extractedItems
        : pendingDraft?.items ?? [];

    // Conversation memory fallback: if user says "এটা অর্ডার করো / order it" after a recent assistant turn
    if (items.length === 0 && history.length > 0) {
      const lastAssistant = [...history]
        .reverse()
        .find((t) => t.role === "assistant");
      if (lastAssistant) {
        items = extractOrderItemsFromText(lastAssistant.text, allProducts);
      }
    }

    const extractedDetails = extractCustomerDetailsFromText(message);
    const mergedDetails = {
      customerName: extractedDetails.customerName ?? pendingDraft?.customerName,
      phone: extractedDetails.phone ?? pendingDraft?.phone,
      area: extractedDetails.area ?? pendingDraft?.area,
      address: extractedDetails.address ?? pendingDraft?.address,
      notes: pendingDraft?.notes,
    };

    if (items.length === 0) {
      const topWinter = allProducts.filter((p) => p.isWinterSpecial && p.stock > 0).slice(0, 3);
      checkoutReplyBn =
        "কোন আইটেমটি অর্ডার করতে চান বলুন (যেমন: '১টি খেজুর গুড়ের কেক ও ২টি কলিজা সিঙ্গারা অর্ডার করো') — সাথে আপনার নাম, ফোন ও ঠিকানা দিলে আমি এখনই COD অর্ডার কনফার্ম করে দেব!";
      checkoutReplyEn =
        "Tell me which item(s) you want to order (for example: 'Order 1 Khejur Gur Cake and 2 Kolija Singara'), along with your name, phone, area, and address to confirm COD checkout right here!";
      agentsInvolved.push({
        agent: "order_checkout",
        roleBn: "COD চেকআউট এজেন্ট",
        roleEn: "COD Checkout Agent",
        status: "needs_info",
        summary: "Awaiting item selection",
      });
      toolsUsed.push({
        tool: "prepareAgentOrder",
        summary: `Suggested ${topWinter.length} in-stock items for quick order`,
      });
    } else {
      const draft = buildOrderDraft(items, mergedDetails);
      if (draft.missingFields.length === 0) {
        const { order, lowStockProducts } = createOrder({
          customerName: draft.customerName!,
          phone: draft.phone!,
          area: draft.area!,
          address: draft.address!,
          notes: draft.notes ?? "Ordered via RukuCakeBerry Multi-Agent AI",
          sourceChannel: "agent",
          items: draft.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        });
        triggerOrderCreatedAutomation(order, lowStockProducts);
        placedOrder = order;

        const itemsSummaryBn = order.items
          .map((i) => `${i.quantity}× ${i.nameBn}`)
          .join(", ");
        const itemsSummaryEn = order.items
          .map((i) => `${i.quantity}× ${i.nameEn}`)
          .join(", ");

        checkoutReplyBn = `🎉 আপনার COD অর্ডার (${order.orderCode}) সফলভাবে কনফার্ম হয়েছে! আইটেম: ${itemsSummaryBn}। মোট বিল: ৳${order.totalBdt} (ডেলিভারি চার্জ: ৳${order.deliveryFeeBdt})। কিচেন টিকিট তৈরি হয়ে গেছে!`;
        checkoutReplyEn = `🎉 Your COD order (${order.orderCode}) is confirmed! Items: ${itemsSummaryEn}. Total: ৳${order.totalBdt} (Delivery: ৳${order.deliveryFeeBdt}). Kitchen ticket triggered!`;

        toolsUsed.push({
          tool: "createCodOrder",
          summary: `Placed ${order.orderCode} (৳${order.totalBdt} COD) & triggered automation`,
        });
        agentsInvolved.push({
          agent: "order_checkout",
          roleBn: "COD চেকআউট এজেন্ট",
          roleEn: "COD Checkout Agent",
          status: "completed",
          summary: `Confirmed order ${order.orderCode} (৳${order.totalBdt})`,
        });
      } else {
        orderDraft = draft;
        const missingLabelsBn: Record<AgentOrderDraft["missingFields"][number], string> = {
          customerName: "নাম",
          phone: "ফোন নম্বর",
          area: "এলাকা",
          address: "পূর্ণ ঠিকানা",
        };
        const missingBnText = draft.missingFields
          .map((f) => missingLabelsBn[f])
          .join(", ");
        const missingEnText = draft.missingFields.join(", ");
        const itemsTextBn = draft.items
          .map((i) => `${i.quantity}× ${i.nameBn}`)
          .join(", ");

        checkoutReplyBn = `আপনার অর্ডারটি (${itemsTextBn} • আনুমানিক ৳${draft.estimatedSubtotalBdt}) রেডি করছি! কনফার্ম করতে নিচের ফর্মে বা চ্যাটে আপনার ${missingBnText} দিন।`;
        checkoutReplyEn = `Preparing your COD order (${draft.items.length} item(s) • subtotal ৳${draft.estimatedSubtotalBdt}). Please provide your ${missingEnText} below or in chat to confirm.`;

        toolsUsed.push({
          tool: "prepareAgentOrder",
          summary: `Drafted ${draft.items.length} item(s); missing: ${missingEnText}`,
        });
        agentsInvolved.push({
          agent: "order_checkout",
          roleBn: "COD চেকআউট এজেন্ট",
          roleEn: "COD Checkout Agent",
          status: "needs_info",
          summary: `Need ${missingEnText} to place COD order`,
        });
      }
    }
  }

  // Facebook Growth Specialist
  let fbPostDraft: AgentChatResponse["fbPostDraft"] | undefined;
  let fbReplyBn = "";
  let fbReplyEn = "";
  if (wantsFacebook) {
    const fbRes = buildFacebookDraftTool(message);
    if (fbRes.draft && fbRes.trace) {
      fbPostDraft = fbRes.draft;
      toolsUsed.push(fbRes.trace);
      fbReplyBn =
        "ফেসবুক পেজ ও বুস্ট ক্যাম্পেইনের জন্য রেডি পোস্ট ও UTM লিংক তৈরি করেছি! কাস্টমাররা লিংকে ক্লিক করলেই সরাসরি আমাদের ওয়েবসাইটে এসে ফ্রি ডেলিভারি অফার দেখতে পাবেন।";
      fbReplyEn =
        "Here is a ready-to-boost Facebook Page caption with a tracked UTM link that brings customers straight to your RukuCakeBerry web store!";
      agentsInvolved.push({
        agent: "facebook_growth",
        roleBn: "ফেসবুক গ্রোথ এজেন্ট",
        roleEn: "Facebook Growth Agent",
        status: "completed",
        summary: "Drafted bilingual FB boost post & UTM link",
      });
    }
  }

  // Menu & Custom Cake Specialist (combo, custom quote, catalog search)
  let customCakeQuote: AgentChatResponse["customCakeQuote"] | undefined;
  let quickCartItems: AgentChatResponse["quickCartItems"] | undefined;
  let suggestedProducts: Product[] = [];
  let menuReplyBn = "";
  let menuReplyEn = "";

  const comboRes = curateComboTool(message);
  if (comboRes.products.length > 0 && comboRes.trace) {
    toolsUsed.push(comboRes.trace);
    suggestedProducts = comboRes.products;
    quickCartItems = comboRes.quickCartItems;
    const total = comboRes.products.reduce((s, p) => s + p.priceBdt, 0);
    menuReplyBn = `আপনার জন্য দারুণ একটি RukuCakeBerry কম্বো সাজিয়েছি (মোট ৳${total})! নিচের বাটনে চাপলেই সবগুলো কার্টে যোগ হয়ে যাবে।`;
    menuReplyEn = `I curated a fresh RukuCakeBerry combo for you totaling ৳${total}! Tap below to add the items directly to your cart.`;
    agentsInvolved.push({
      agent: "menu_cake",
      roleBn: "মেনু ও কম্বো এজেন্ট",
      roleEn: "Menu & Combo Agent",
      status: "completed",
      summary: `Curated ${comboRes.products.length}-item combo (৳${total})`,
    });
  }

  const quoteRes = quoteCustomCakeTool(message);
  if (quoteRes.quote && quoteRes.trace) {
    toolsUsed.push(quoteRes.trace);
    customCakeQuote = quoteRes.quote;
    if (suggestedProducts.length === 0) {
      suggestedProducts = listProducts({ category: "signature-cakes" }).slice(0, 3);
    }
    const qBn = `আপনার ${quoteRes.quote.weightPound} পাউন্ড ${quoteRes.quote.flavor} কাস্টম কেকের আনুমানিক মূল্য ৳${quoteRes.quote.estimatedPriceBdt} (প্রস্তুত সময় ~${quoteRes.quote.prepHours} ঘণ্টা)। কেকের ওপর লেখা সম্পূর্ণ ফ্রি!`;
    const qEn = `Estimated quote for a ${quoteRes.quote.weightPound} lb ${quoteRes.quote.flavor} custom cake is ৳${quoteRes.quote.estimatedPriceBdt} (prep time ~${quoteRes.quote.prepHours} hrs, custom inscription free).`;
    menuReplyBn = menuReplyBn ? `${menuReplyBn}\n\n${qBn}` : qBn;
    menuReplyEn = menuReplyEn ? `${menuReplyEn}\n\n${qEn}` : qEn;
    agentsInvolved.push({
      agent: "menu_cake",
      roleBn: "কাস্টম কেক এজেন্ট",
      roleEn: "Custom Cake Agent",
      status: "completed",
      summary: `${quoteRes.quote.weightPound}lb ${quoteRes.quote.flavor} ≈ ৳${quoteRes.quote.estimatedPriceBdt}`,
    });
  }

  // Run catalog search if no specialized reply yet OR user explicitly asked for menu/products alongside another intent
  const asksCatalog =
    norm.includes("cake") ||
    norm.includes("কেক") ||
    norm.includes("singara") ||
    norm.includes("সিঙ্গারা") ||
    norm.includes("somocha") ||
    norm.includes("সমুচা") ||
    norm.includes("pastry") ||
    norm.includes("পেস্ট্রি") ||
    norm.includes("winter") ||
    norm.includes("শীত") ||
    norm.includes("menu") ||
    norm.includes("মেনু") ||
    (!wantsTracking && !wantsCheckout && !wantsFacebook && !customCakeQuote && suggestedProducts.length === 0);

  if (asksCatalog && suggestedProducts.length === 0) {
    const searchRes = searchCatalogTool(message);
    if (searchRes.products.length > 0) {
      toolsUsed.push(searchRes.trace);
      suggestedProducts = searchRes.products;
      if (!quickCartItems && !wantsCheckout) {
        quickCartItems = searchRes.products.slice(0, 2).map((p) => ({
          productId: p.id,
          quantity: 1,
        }));
      }
      const namesBn = searchRes.products.map((p) => `${p.nameBn} (৳${p.priceBdt})`).join(", ");
      const namesEn = searchRes.products.map((p) => `${p.nameEn} (৳${p.priceBdt})`).join(", ");
      const sBn = `RukuCakeBerry-তে আপনার পছন্দের সাথে মিলে এমন আইটেমগুলো হলো: ${namesBn}। নিচে থেকে কার্টে যোগ বা অর্ডার করতে পারেন!`;
      const sEn = `Matching RukuCakeBerry items crafted by Rokeya Begum: ${namesEn}. You can add them to your cart or order directly!`;
      if (!wantsCheckout || !orderDraft) {
        menuReplyBn = menuReplyBn ? `${menuReplyBn}\n\n${sBn}` : sBn;
        menuReplyEn = menuReplyEn ? `${menuReplyEn}\n\n${sEn}` : sEn;
      }
      if (!agentsInvolved.some((a) => a.agent === "menu_cake")) {
        agentsInvolved.push({
          agent: "menu_cake",
          roleBn: "মেনু ও ক্যাটালগ এজেন্ট",
          roleEn: "Menu & Catalog Agent",
          status: "completed",
          summary: `Found ${searchRes.products.length} matching item(s)`,
        });
      }
    }
  }

  if (wantsFacebook && suggestedProducts.length === 0) {
    suggestedProducts = listProducts({ winterOnly: true }).slice(0, 3);
  }

  // Supervisor merges multi-agent outputs cleanly
  const bnParts = [checkoutReplyBn, trackReplyBn, menuReplyBn, fbReplyBn].filter(Boolean);
  const enParts = [checkoutReplyEn, trackReplyEn, menuReplyEn, fbReplyEn].filter(Boolean);

  if (bnParts.length === 0) {
    const featured = allProducts.filter((p) => p.isFeatured).slice(0, 4);
    suggestedProducts = featured;
    bnParts.push(
      `স্বাগতম RukuCakeBerry-তে ("${BRAND_INFO.sloganBn}")! আমাদের কাছে শীতের কেক, লবঙ্গ লতিকা, পেস্ট্রি, ডোনাট, গরম সিঙ্গারা-সমুচা ও ঘরোয়া ফুড প্রসেসিং সহ মোট ${allProducts.length}টি আইটেম আছে। আপনি কি শীতের কেক, কম্বো, কাস্টম কেকের দাম জানতে চান নাকি সরাসরি অর্ডার করতে চান?`
    );
    enParts.push(
      `Welcome to RukuCakeBerry ("${BRAND_INFO.sloganBanglish}")! We offer ${allProducts.length} homemade items including Winter Cakes, Lobongo Lotika, Pastries, Donuts, hot Singara & Somocha, and Food Processing packs. Ask for recommendations, a custom cake quote, or order directly!`
    );
    agentsInvolved.push({
      agent: "menu_cake",
      roleBn: "মেনু ও কনসিয়ার্জ এজেন্ট",
      roleEn: "Menu Concierge Agent",
      status: "completed",
      summary: `Showcased ${featured.length} featured items`,
    });
  }

  // Supervisor trace always leads the pipeline
  const supervisorTrace: AgentStepTrace = {
    agent: "supervisor",
    roleBn: "সুপারভাইজার রাউটার",
    roleEn: "Supervisor Router",
    status: agentsInvolved.some((a) => a.status === "needs_info")
      ? "needs_info"
      : "completed",
    summary: `Coordinated ${agentsInvolved.length} specialist agent(s)`,
  };

  const mergedBn = bnParts.join("\n\n");
  const mergedEn = enParts.join("\n\n");
  const polished = await maybePolishSummaryWithLlm(message, mergedBn, mergedEn);
  if (polished.usedLlm) {
    toolsUsed.push({
      tool: "supervisorLlmPolish",
      summary: "Refined multi-agent reply with LLM",
    });
  }

  return {
    replyBn: polished.replyBn,
    replyEn: polished.replyEn,
    suggestedProducts,
    quickCartItems,
    customCakeQuote,
    fbPostDraft,
    agentsInvolved: [supervisorTrace, ...agentsInvolved],
    trackedOrder,
    placedOrder,
    orderDraft,
    toolsUsed,
  };
}

export async function runOwnerCopilotAgent(
  message: string,
  history: AgentChatHistoryTurn[] = []
): Promise<AgentChatResponse> {
  const norm = normalizeText(message);
  const toolsUsed: AgentToolTrace[] = [];
  const agentsInvolved: AgentStepTrace[] = [];

  const orders = listOrders();
  const products = listProducts({ includeInactive: true });
  const campaigns = listFacebookCampaigns();

  const activeOrders = orders.filter((o) => o.status !== "cancelled");
  const pendingOrders = orders.filter(
    (o) => o.status === "pending" || o.status === "confirmed" || o.status === "preparing"
  );
  const totalRevenueBdt = activeOrders.reduce((s, o) => s + o.totalBdt, 0);
  const facebookOrders = orders.filter(
    (o) => o.sourceChannel === "facebook" || o.utmSource?.toLowerCase() === "facebook"
  ).length;
  const lowStockProducts = products
    .filter((p) => p.stock <= 5)
    .map((p) => ({
      id: p.id,
      nameBn: p.nameBn,
      nameEn: p.nameEn,
      stock: p.stock,
    }));
  const topCampaigns = [...campaigns]
    .sort((a, b) => b.conversions * 5 + b.clicks - (a.conversions * 5 + a.clicks))
    .slice(0, 3)
    .map((c) => ({
      title: c.title,
      clicks: c.clicks,
      conversions: c.conversions,
    }));

  const ownerInsights: AgentOwnerInsights = {
    totalOrders: orders.length,
    pendingOrders: pendingOrders.length,
    totalRevenueBdt,
    facebookOrders,
    lowStockProducts,
    topCampaigns,
  };

  toolsUsed.push({
    tool: "queryOwnerAnalytics",
    summary: `Scanned ${orders.length} orders, ${products.length} products, ${campaigns.length} campaigns`,
  });

  const bnParts: string[] = [];
  const enParts: string[] = [];

  const asksSales =
    norm.includes("sale") ||
    norm.includes("revenue") ||
    norm.includes("order") ||
    norm.includes("বিক্রি") ||
    norm.includes("আয়") ||
    norm.includes("অর্ডার") ||
    norm.includes("পেন্ডিং") ||
    norm.includes("pending");

  const asksStock =
    norm.includes("stock") ||
    norm.includes("inventory") ||
    norm.includes("স্টক") ||
    norm.includes("কম") ||
    norm.includes("low");

  const asksDigest =
    norm.includes("digest") ||
    norm.includes("ডাইজেস্ট") ||
    norm.includes("report") ||
    norm.includes("রিপোর্ট");

  const asksBoost =
    norm.includes("boost") ||
    norm.includes("facebook") ||
    norm.includes("fb") ||
    norm.includes("campaign") ||
    norm.includes("বুস্ট") ||
    norm.includes("ফেসবুক") ||
    norm.includes("পোস্ট");

  const asksAll = !asksSales && !asksStock && !asksDigest && !asksBoost;

  if (asksSales || asksAll) {
    bnParts.push(
      `📊 সেলস ও অর্ডার আপডেট: মোট ${orders.length}টি অর্ডার (মোট বিক্রি ৳${totalRevenueBdt}), এর মধ্যে ${pendingOrders.length}টি অর্ডার কিচেন/ডেলিভারির জন্য চলমান এবং ${facebookOrders}টি অর্ডার Facebook থেকে এসেছে।`
    );
    enParts.push(
      `📊 Sales & Orders Summary: ${orders.length} total orders (৳${totalRevenueBdt} total revenue), ${pendingOrders.length} active orders in kitchen/delivery queue, and ${facebookOrders} Facebook-attributed orders.`
    );
  }

  if (asksStock || asksAll) {
    if (lowStockProducts.length > 0) {
      const lowBn = lowStockProducts
        .slice(0, 5)
        .map((p) => `${p.nameBn} (${p.stock}টি)`)
        .join(", ");
      const lowEn = lowStockProducts
        .slice(0, 5)
        .map((p) => `${p.nameEn} (${p.stock} left)`)
        .join(", ");
      bnParts.push(`⚠️ লো-স্টক সতর্কতা (${lowStockProducts.length}টি): ${lowBn} — দ্রুত স্টক বাড়ান।`);
      enParts.push(`⚠️ Low Stock Alert (${lowStockProducts.length}): ${lowEn} — restock soon.`);
    } else {
      bnParts.push(`✅ সব ${products.length}টি আইটেমের স্টক পর্যাপ্ত আছে (কোনো লো-স্টক নেই)।`);
      enParts.push(`✅ All ${products.length} items have healthy stock levels.`);
    }
  }

  if (asksDigest) {
    insertAutomationLog({
      eventType: "daily_promo_digest",
      title: `Owner AI Digest (${orders.length} orders, ৳${totalRevenueBdt}, ${lowStockProducts.length} low stock)`,
      channel: "analytics",
      payload: {
        ordersCount: orders.length,
        totalRevenueBdt,
        lowStockCount: lowStockProducts.length,
        historyTurns: history.length,
      },
    });
    toolsUsed.push({
      tool: "recordOwnerDigest",
      summary: "Logged daily_promo_digest in automation_logs",
    });
    bnParts.push("📝 ডেইলি কিচেন ও সেলস ডাইজেস্ট অটোমেশন লগে সংরক্ষণ করা হয়েছে!");
    enParts.push("📝 Daily kitchen & sales digest has been logged in Automation Engine!");
  }

  agentsInvolved.push({
    agent: "owner_ops",
    roleBn: "মালিক অপারেশনস এজেন্ট",
    roleEn: "Owner Operations Agent",
    status: "completed",
    summary: `৳${totalRevenueBdt} revenue • ${pendingOrders.length} pending • ${lowStockProducts.length} low stock`,
  });

  let fbPostDraft: AgentChatResponse["fbPostDraft"] | undefined;
  let suggestedProducts: Product[] = [];

  if (asksBoost || asksAll) {
    // Pick highest-stock winter/featured item to boost safely
    const boostCandidate =
      [...products]
        .filter((p) => p.active && p.stock > 5)
        .sort((a, b) => Number(b.isWinterSpecial) - Number(a.isWinterSpecial) || b.stock - a.stock)[0] ??
      products[0];

    if (boostCandidate) {
      suggestedProducts = [boostCandidate];
      const createsCampaign =
        norm.includes("তৈরি") ||
        norm.includes("বানাও") ||
        norm.includes("generate") ||
        norm.includes("create") ||
        norm.includes("campaign");

      if (createsCampaign) {
        const { campaign } = generateAndSaveFacebookCampaign({
          targetCategory: boostCandidate.category,
          budgetPerDayBdt: 450,
          highlightProductId: boostCandidate.id,
        });
        fbPostDraft = {
          captionBn: `${campaign.captionBn}\n\n${campaign.hashtags}`,
          captionEn: `${campaign.captionEn}\n\n${campaign.hashtags}`,
          utmUrl: campaign.ctaUrl,
        };
        toolsUsed.push({
          tool: "createOwnerBoostCampaign",
          summary: `Created campaign for ${boostCandidate.nameEn}`,
        });
      } else {
        const utmUrl = `/?utm_source=facebook&utm_medium=boost&utm_campaign=owner-ai-${boostCandidate.slug}&category=${boostCandidate.category}`;
        fbPostDraft = {
          captionBn: `🎂 ${BRAND_INFO.name} — রোকেয়া বেগমের সেরা পছন্দ!\n✨ ${boostCandidate.nameBn} (মাত্র ৳${boostCandidate.priceBdt} • স্টক ${boostCandidate.stock}টি)\n✅ ক্যাশ অন ডেলিভারি (COD) — অর্ডার করুন: ${utmUrl}`,
          captionEn: `🎂 ${BRAND_INFO.name} — Rokeya Begum's Top Pick!\n✨ ${boostCandidate.nameEn} (Only ৳${boostCandidate.priceBdt} • ${boostCandidate.stock} in stock)\n✅ Cash on Delivery (COD) — Order now: ${utmUrl}`,
          utmUrl,
        };
        toolsUsed.push({
          tool: "recommendBoostProduct",
          summary: `Recommended ${boostCandidate.nameEn} (${boostCandidate.stock} in stock)`,
        });
      }

      bnParts.push(
        `📘 ফেসবুক গ্রোথ সাজেশন: এখন "${boostCandidate.nameBn}" (${boostCandidate.stock}টি স্টকে আছে) বুস্ট করার জন্য সেরা—নিচে রেডি ক্যাপশন ও UTM লিংক দেওয়া হলো।`
      );
      enParts.push(
        `📘 Facebook Growth Pick: "${boostCandidate.nameEn}" (${boostCandidate.stock} in stock) is your best boost candidate right now—ready caption & UTM link attached below.`
      );

      agentsInvolved.push({
        agent: "facebook_growth",
        roleBn: "ফেসবুক গ্রোথ এজেন্ট",
        roleEn: "Facebook Growth Agent",
        status: "completed",
        summary: `Prepared boost pick: ${boostCandidate.nameEn}`,
      });
    }
  }

  const supervisorTrace: AgentStepTrace = {
    agent: "supervisor",
    roleBn: "মালিক কোপাইলট সুপারভাইজার",
    roleEn: "Owner Copilot Supervisor",
    status: "completed",
    summary: `Coordinated ${agentsInvolved.length} owner specialist(s)`,
  };

  return {
    replyBn: bnParts.join("\n\n"),
    replyEn: enParts.join("\n\n"),
    suggestedProducts,
    fbPostDraft,
    agentsInvolved: [supervisorTrace, ...agentsInvolved],
    ownerInsights,
    toolsUsed,
  };
}
