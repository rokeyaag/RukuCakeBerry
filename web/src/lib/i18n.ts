import type { CategorySlug, Locale, OrderStatus } from "./types";

export const BRAND_INFO = {
  name: "RukuCakeBerry",
  websiteDomain: "www.rukucakeberry.com",
  websiteUrl: "https://www.rukucakeberry.com",
  ownerBn: "রোকেয়া বেগম",
  ownerEn: "Rokeya Begum",
  sloganBn: "প্রতিটি কামড়ে মিষ্টি ভালোবাসা",
  sloganBanglish: "Protiti kamore misty valobasa",
  sloganEn: "Sweet love in every bite",
  deliveryFeeBdt: 60,
  freeDeliveryThresholdBdt: 1200,
  facebookPageHandle: "RukuCakeBerry",
};

export const CATEGORY_LABELS: Record<
  CategorySlug | "all",
  { bn: string; en: string }
> = {
  all: { bn: "সব আইটেম (31টি)", en: "All Items (31)" },
  "winter-cakes": { bn: "শীতের স্পেশাল কেক", en: "Winter Cakes" },
  "signature-cakes": { bn: "সিগনেচার ও কাস্টম কেক", en: "Signature Cakes" },
  pastry: { bn: "পেস্ট্রি ও ডেজার্ট", en: "Pastry & Desserts" },
  "singara-somocha": { bn: "সিঙ্গারা, সমুচা ও স্ন্যাকস", en: "Singara & Somocha" },
  "food-processing": { bn: "ফুড প্রসেসিং ও হোমমেড", en: "Food Processing" },
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, { bn: string; en: string }> = {
  pending: { bn: "অপেক্ষমান", en: "Pending" },
  confirmed: { bn: "নিশ্চিত হয়েছে", en: "Confirmed" },
  preparing: { bn: "তৈরি হচ্ছে", en: "Baking / Preparing" },
  out_for_delivery: { bn: "ডেলিভারির পথে", en: "Out for Delivery" },
  delivered: { bn: "ডেলিভারি সম্পন্ন", en: "Delivered" },
  cancelled: { bn: "বাতিল", en: "Cancelled" },
};

export const UI_TEXT: Record<
  Locale,
  {
    navHome: string;
    navMenu: string;
    navAgent: string;
    navAdmin: string;
    navTrack: string;
    heroBadge: string;
    heroTitle: string;
    heroSubtitle: string;
    ctaOrderNow: string;
    ctaAskAgent: string;
    fbBannerTitle: string;
    fbBannerSubtitle: string;
    searchPlaceholder: string;
    winterOnly: string;
    addToCart: string;
    outOfStock: string;
    cartTitle: string;
    emptyCart: string;
    subtotal: string;
    deliveryFee: string;
    freeDeliveryNote: string;
    total: string;
    codBadge: string;
    checkoutTitle: string;
    customerName: string;
    phone: string;
    area: string;
    address: string;
    notes: string;
    placeOrderCod: string;
    orderSuccessTitle: string;
    orderSuccessCode: string;
    trackTitle: string;
    trackPlaceholder: string;
    trackButton: string;
    agentTitle: string;
    agentSubtitle: string;
    agentPlaceholder: string;
    agentSend: string;
    installPwaHint: string;
    mobileAppBadge: string;
  }
> = {
  bn: {
    navHome: "হোম",
    navMenu: "মেনু (31 আইটেম)",
    navAgent: "AI অ্যাসিস্ট্যান্ট",
    navAdmin: "মালিক প্যানেল",
    navTrack: "অর্ডার ট্র্যাক",
    heroBadge: "রোকেয়া বেগমের হাতে তৈরি • ফুড প্রসেসিং ও বেকারি",
    heroTitle: "প্রতিটি কামড়ে মিষ্টি ভালোবাসা",
    heroSubtitle:
      "শীতের খেজুর গুড়ের কেক, ফ্রেশ পেস্ট্রি, গরম মচমচে সিঙ্গারা-সমুচা ও ঘরোয়া ফুড প্রসেসিং আইটেম — সরাসরি আপনার দরজায় ক্যাশ অন ডেলিভারিতে।",
    ctaOrderNow: "31টি আইটেম দেখুন",
    ctaAskAgent: "AI কেক অ্যাসিস্ট্যান্ট",
    fbBannerTitle: "ফেসবুক পেজ থেকে বিশেষ স্বাগতম!",
    fbBannerSubtitle:
      "RukuCakeBerry ফেসবুক ক্যাম্পেইন থেকে আসায় পাচ্ছেন ১,২০০৳+ অর্ডারে ফ্রি ডেলিভারি।",
    searchPlaceholder: "কেক, পেস্ট্রি, সিঙ্গারা, সমুচা বা গুড় খুঁজুন...",
    winterOnly: "শীতের স্পেশাল",
    addToCart: "অর্ডার করুন",
    outOfStock: "স্টক শেষ",
    cartTitle: "আপনার অর্ডার ঝুড়ি",
    emptyCart: "আপনার ঝুড়ি খালি। পছন্দের কেক বা স্ন্যাকস যোগ করুন!",
    subtotal: "সাবটোটাল",
    deliveryFee: "ডেলিভারি চার্জ",
    freeDeliveryNote: "১,২০০৳+ অর্ডারে ডেলিভারি ফ্রি!",
    total: "সর্বমোট (COD)",
    codBadge: "ক্যাশ অন ডেলিভারি (COD)",
    checkoutTitle: "ডেলিভারি তথ্য দিন",
    customerName: "আপনার নাম",
    phone: "মোবাইল নম্বর (যেমন: 017xxxxxxxx)",
    area: "এলাকা / থানা",
    address: "সম্পূর্ণ ঠিকানা",
    notes: "বিশেষ নির্দেশনা (কেকের লেখা বা সময়)",
    placeOrderCod: "ক্যাশ অন ডেলিভারিতে অর্ডার কনফার্ম করুন",
    orderSuccessTitle: "অর্ডার সফলভাবে গ্রহণ করা হয়েছে!",
    orderSuccessCode: "অর্ডার কোড",
    trackTitle: "অর্ডার স্ট্যাটাস দেখুন",
    trackPlaceholder: "অর্ডার কোড (যেমন CB-1001) বা ফোন নম্বর লিখুন",
    trackButton: "খুঁজুন",
    agentTitle: "RukuCakeBerry স্মার্ট AI অ্যাসিস্ট্যান্ট",
    agentSubtitle:
      "বাংলা, বাংলিশ বা ইংরেজিতে জিজ্ঞেস করুন — কাস্টম কেক দাম, শীতের আইটেম সাজেশন বা অর্ডার ট্র্যাকিং!",
    agentPlaceholder: "লিখুন: শীতের কেক কি কি আছে? / 2 pound chocolate cake koto?",
    agentSend: "পাঠান",
    installPwaHint: "মোবাইলে অ্যাপ হিসেবে সেভ করতে ব্রাউজার মেনু থেকে 'Add to Home screen' চাপুন।",
    mobileAppBadge: "Web + PWA + Mobile App সংযুক্ত",
  },
  en: {
    navHome: "Home",
    navMenu: "Menu (31 Items)",
    navAgent: "AI Assistant",
    navAdmin: "Owner Hub",
    navTrack: "Track Order",
    heroBadge: "Crafted by Rokeya Begum • Bakery & Food Processing",
    heroTitle: "Protiti kamore misty valobasa",
    heroSubtitle:
      "Fresh winter cakes, soft pastries, crispy hot singara & somocha, and homemade food-processing staples — delivered to your doorstep with Cash on Delivery.",
    ctaOrderNow: "Explore 31 Items",
    ctaAskAgent: "Ask RukuCakeBerry AI",
    fbBannerTitle: "Welcome from our RukuCakeBerry Facebook Page!",
    fbBannerSubtitle:
      "Facebook visitors enjoy FREE delivery on orders over ৳1,200.",
    searchPlaceholder: "Search winter cake, pastry, singara, somocha...",
    winterOnly: "Winter Special",
    addToCart: "Order Now",
    outOfStock: "Out of Stock",
    cartTitle: "Your Order Cart",
    emptyCart: "Your cart is empty. Add your favorite RukuCakeBerry treats!",
    subtotal: "Subtotal",
    deliveryFee: "Delivery Fee",
    freeDeliveryNote: "Free delivery on orders ৳1,200+",
    total: "Total (Cash on Delivery)",
    codBadge: "Cash on Delivery (COD)",
    checkoutTitle: "Delivery Details",
    customerName: "Full Name",
    phone: "Mobile Number (e.g. 017xxxxxxxx)",
    area: "Area / Zone",
    address: "Full Delivery Address",
    notes: "Special Note (cake inscription or preferred time)",
    placeOrderCod: "Confirm Order (Cash on Delivery)",
    orderSuccessTitle: "Order Placed Successfully!",
    orderSuccessCode: "Order Code",
    trackTitle: "Track Your Order",
    trackPlaceholder: "Enter Order Code (e.g. CB-1001) or Phone",
    trackButton: "Track",
    agentTitle: "RukuCakeBerry Agentic AI Concierge",
    agentSubtitle:
      "Ask in Bangla, Banglish, or English — winter specials, custom cake quotes, snack combos, or order tracking!",
    agentPlaceholder: "Ask: siter cake ki ache? / Suggest combo under 800 BDT",
    agentSend: "Send",
    installPwaHint: "Tap 'Add to Home screen' in your browser to install RukuCakeBerry as a mobile app.",
    mobileAppBadge: "Connected Web + PWA + Mobile App",
  },
};
