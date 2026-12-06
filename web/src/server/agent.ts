import { BRAND_INFO } from "../lib/i18n";
import type { AgentChatResponse, AgentToolTrace, Product } from "../lib/types";
import { getOrderByCodeOrId, listProducts } from "./db";

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function searchCatalogTool(query: string): {
  products: Product[];
  trace: AgentToolTrace;
} {
  const norm = normalizeText(query);
  const all = listProducts();

  const keywordMap: Array<{ terms: string[]; filter: (p: Product) => boolean }> = [
    {
      terms: ["winter", "siter", "sheet", "শীত", "খেজুর", "গুড়", "gur", "nolen", "lobongo", "lotika", "pitha", "পিঠা", "লবঙ্গ"],
      filter: (p) => p.isWinterSpecial || p.category === "winter-cakes",
    },
    {
      terms: ["pastry", "pasty", "পেস্ট্রি", "jar", "pudding", "মৌস", "ব্রাউনি", "donut", "ডোনাট", "pound", "পাউন্ড"],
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

  // Fallback token match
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
  } else if (norm.includes("gur") || norm.includes("গুড়") || norm.includes("winter") || norm.includes("শীত")) {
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

export async function runCakeBerryAgent(message: string): Promise<AgentChatResponse> {
  const toolsUsed: AgentToolTrace[] = [];
  const norm = normalizeText(message);

  // 1. Check Order Tracking intent
  const codeMatch = message.match(/CB-\d{3,6}/i);
  if (
    codeMatch ||
    norm.includes("track") ||
    norm.includes("order status") ||
    norm.includes("অর্ডার কোথায়")
  ) {
    const code = codeMatch ? codeMatch[0].toUpperCase() : "";
    const order = code ? getOrderByCodeOrId(code) : null;
    toolsUsed.push({
      tool: "checkOrderStatus",
      summary: order ? `Found ${order.orderCode} (${order.status})` : "No matching order code",
    });

    if (order) {
      return {
        replyBn: `অর্ডার ${order.orderCode} পাওয়া গেছে! বর্তমান অবস্থা: "${order.status}"। মোট বিল: ৳${order.totalBdt} (COD)। ডেলিভারি এলাকা: ${order.area}।`,
        replyEn: `Order ${order.orderCode} found! Current status: "${order.status}". Total: ৳${order.totalBdt} (Cash on Delivery) to ${order.area}.`,
        suggestedProducts: [],
        toolsUsed,
      };
    }
    return {
      replyBn:
        "অর্ডার ট্র্যাক করতে আপনার অর্ডার কোড (যেমন CB-1001) লিখুন অথবা উপরের 'অর্ডার ট্র্যাক' ট্যাবে যান।",
      replyEn:
        "Please share your order code (for example CB-1001) or open the Track Order tab to check live status.",
      suggestedProducts: [],
      toolsUsed,
    };
  }

  // 2. Facebook Post / Boost Draft intent
  const fbRes = buildFacebookDraftTool(message);
  if (fbRes.draft && fbRes.trace) {
    toolsUsed.push(fbRes.trace);
    return {
      replyBn:
        "ফেসবুক পেজ ও বুস্ট ক্যাম্পেইনের জন্য রেডি পোস্ট ও UTM লিংক তৈরি করেছি! কাস্টমাররা লিংকে ক্লিক করলেই সরাসরি আমাদের ওয়েবসাইটে এসে ফ্রি ডেলিভারি অফার দেখতে পাবেন।",
      replyEn:
        "Here is a ready-to-boost Facebook Page caption with a tracked UTM link that brings customers straight to your RukuCakeBerry web store!",
      suggestedProducts: listProducts({ winterOnly: true }).slice(0, 3),
      fbPostDraft: fbRes.draft,
      toolsUsed,
    };
  }

  // 3. Combo Curator
  const comboRes = curateComboTool(message);
  if (comboRes.products.length > 0 && comboRes.trace) {
    toolsUsed.push(comboRes.trace);
    const total = comboRes.products.reduce((s, p) => s + p.priceBdt, 0);
    return {
      replyBn: `আপনার জন্য দারুণ একটি RukuCakeBerry কম্বো সাজিয়েছি (মোট ৳${total})! নিচের বাটনে চাপলেই সবগুলো কার্টে যোগ হয়ে যাবে।`,
      replyEn: `I curated a fresh RukuCakeBerry combo for you totaling ৳${total}! Tap below to add the items directly to your cart.`,
      suggestedProducts: comboRes.products,
      quickCartItems: comboRes.quickCartItems,
      toolsUsed,
    };
  }

  // 4. Custom Cake Quote
  const quoteRes = quoteCustomCakeTool(message);
  if (quoteRes.quote && quoteRes.trace) {
    toolsUsed.push(quoteRes.trace);
    const related = listProducts({ category: "signature-cakes" }).slice(0, 3);
    return {
      replyBn: `আপনার ${quoteRes.quote.weightPound} পাউন্ড ${quoteRes.quote.flavor} কাস্টম কেকের আনুমানিক মূল্য ৳${quoteRes.quote.estimatedPriceBdt} (প্রস্তুত সময় ~${quoteRes.quote.prepHours} ঘণ্টা)। কেকের ওপর লেখা সম্পূর্ণ ফ্রি!`,
      replyEn: `Estimated quote for a ${quoteRes.quote.weightPound} lb ${quoteRes.quote.flavor} custom cake is ৳${quoteRes.quote.estimatedPriceBdt} (prep time ~${quoteRes.quote.prepHours} hrs, custom inscription free).`,
      suggestedProducts: related,
      customCakeQuote: quoteRes.quote,
      toolsUsed,
    };
  }

  // 5. Catalog Search across all 28 items
  const searchRes = searchCatalogTool(message);
  toolsUsed.push(searchRes.trace);

  if (searchRes.products.length > 0) {
    const namesBn = searchRes.products.map((p) => `${p.nameBn} (৳${p.priceBdt})`).join(", ");
    const namesEn = searchRes.products.map((p) => `${p.nameEn} (৳${p.priceBdt})`).join(", ");
    return {
      replyBn: `RukuCakeBerry-তে আপনার পছন্দের সাথে মিলে এমন আইটেমগুলো হলো: ${namesBn}। নিচে থেকে সরাসরি কার্টে যোগ করতে পারেন!`,
      replyEn: `Here are matching RukuCakeBerry items crafted by Rokeya Begum: ${namesEn}. You can add any of them to your cart right below!`,
      suggestedProducts: searchRes.products,
      quickCartItems: searchRes.products.slice(0, 2).map((p) => ({
        productId: p.id,
        quantity: 1,
      })),
      toolsUsed,
    };
  }

  // 6. Default helpful concierge showcase
  const featured = listProducts().filter((p) => p.isFeatured).slice(0, 4);
  return {
    replyBn: `স্বাগতম RukuCakeBerry-তে ("${BRAND_INFO.sloganBn}")! আমাদের কাছে শীতের কেক, লবঙ্গ লতিকা, পেস্ট্রি, ডোনাট, গরম সিঙ্গারা-সমুচা ও ঘরোয়া ফুড প্রসেসিং সহ মোট ৩১টি আইটেম আছে। আপনি কি শীতের কেক, স্ন্যাকস নাকি কাস্টম কেকের দাম জানতে চান?`,
    replyEn: `Welcome to RukuCakeBerry ("${BRAND_INFO.sloganBanglish}")! We offer 31 homemade items including Winter Cakes, Lobongo Lotika, Pastries, Donuts, hot Singara & Somocha, and Food Processing packs. Would you like winter recommendations, a snack combo, or a custom cake quote?`,
    suggestedProducts: featured,
    toolsUsed,
  };
}
