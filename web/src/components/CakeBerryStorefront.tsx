"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  Bot,
  CheckCircle2,
  Facebook,
  Flame,
  Globe,
  Home,
  LayoutDashboard,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Smartphone,
  Snowflake,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  BRAND_INFO,
  CATEGORY_LABELS,
  UI_TEXT,
} from "@/lib/i18n";
import type { CategorySlug, Locale, Order, Product, ProductReview } from "@/lib/types";
import { AgentChatPanel } from "./AgentChatPanel";
import { CustomerReviewsSection } from "./CustomerReviewsSection";
import { HeroCarousel } from "./HeroCarousel";
import { OrderTrackingPanel } from "./OrderTrackingPanel";

interface CartItem {
  product: Product;
  quantity: number;
}

export function CakeBerryStorefront({
  initialProducts,
}: {
  initialProducts: Product[];
}) {
  const [locale, setLocale] = useState<Locale>("bn");
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [selectedCategory, setSelectedCategory] = useState<CategorySlug | "all">("all");
  const [winterOnly, setWinterOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Facebook UTM tracking state
  const [fbContext, setFbContext] = useState<{
    fromFacebook: boolean;
    campaign?: string;
    medium?: string;
  }>({ fromFacebook: false });

  // Checkout state
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("Dhaka");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  // Product review modal state
  const [reviewProduct, setReviewProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewerName, setReviewerName] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const t = UI_TEXT[locale];

  // Register PWA service worker + detect locale + detect Facebook UTM referral
  useEffect(() => {
    const savedLocale = window.localStorage.getItem("cakeberry_locale");
    if (savedLocale === "en" || savedLocale === "bn") {
      setLocale(savedLocale);
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get("utm_source");
    const utmCampaign = params.get("utm_campaign") ?? undefined;
    const utmMedium = params.get("utm_medium") ?? undefined;
    const catParam = params.get("category") as CategorySlug | "all" | null;

    if (catParam && CATEGORY_LABELS[catParam]) {
      setSelectedCategory(catParam);
    }

    if (utmSource?.toLowerCase() === "facebook") {
      setFbContext({
        fromFacebook: true,
        campaign: utmCampaign,
        medium: utmMedium,
      });
      fetch("/api/facebook/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ utmCampaign, utmMedium }),
      }).catch(() => {});
    }
  }, []);

  function toggleLocale(next: Locale) {
    setLocale(next);
    window.localStorage.setItem("cakeberry_locale", next);
  }

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== "all" && p.category !== selectedCategory) {
        return false;
      }
      if (winterOnly && !p.isWinterSpecial) return false;
      if (q) {
        const hay = `${p.nameBn} ${p.nameEn} ${p.descriptionBn} ${p.descriptionEn} ${p.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, selectedCategory, winterOnly, searchQuery]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );
  const subtotalBdt = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.priceBdt * item.quantity, 0),
    [cart]
  );
  const deliveryFeeBdt =
    subtotalBdt === 0 || subtotalBdt >= BRAND_INFO.freeDeliveryThresholdBdt
      ? 0
      : BRAND_INFO.deliveryFeeBdt;
  const totalBdt = subtotalBdt + deliveryFeeBdt;

  function addToCart(product: Product, qty = 1) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + qty) }
            : i
        );
      }
      return [...prev, { product, quantity: Math.min(product.stock, qty) }];
    });
  }

  function addQuickCombo(items: Array<{ productId: string; quantity: number }>) {
    for (const entry of items) {
      const found = products.find((p) => p.id === entry.productId);
      if (found) addToCart(found, entry.quantity);
    }
    setCartOpen(true);
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId
            ? { ...i, quantity: Math.min(i.product.stock, i.quantity + delta) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0 || submittingOrder) return;
    setSubmittingOrder(true);
    setOrderError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          phone,
          area,
          address,
          notes,
          sourceChannel: fbContext.fromFacebook ? "facebook" : "web",
          utmSource: fbContext.fromFacebook ? "facebook" : undefined,
          utmMedium: fbContext.medium,
          utmCampaign: fbContext.campaign,
          items: cart.map((c) => ({
            productId: c.product.id,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to place order");
      }

      setPlacedOrder(data.order as Order);
      setCart([]);
      // Refresh catalog stock after purchase
      const prodRes = await fetch("/api/products");
      if (prodRes.ok) {
        const prodJson = await prodRes.json();
        setProducts(prodJson.products as Product[]);
      }
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Order failed");
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function openReviews(product: Product) {
    setReviewProduct(product);
    setReviews([]);
    setReviewsLoading(true);
    try {
      const res = await fetch(
        `/api/reviews?productId=${encodeURIComponent(product.id)}`
      );
      if (res.ok) {
        const data = await res.json();
        setReviews((data.reviews ?? []) as ProductReview[]);
      }
    } finally {
      setReviewsLoading(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewProduct || submittingReview) return;
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: reviewProduct.id,
          reviewerName,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          review: ProductReview;
          product: Product;
        };
        setReviews((prev) => [data.review, ...prev]);
        setReviewProduct(data.product);
        setProducts((prev) =>
          prev.map((p) => (p.id === data.product.id ? data.product : p))
        );
        setReviewerName("");
        setReviewComment("");
        setReviewRating(5);
      }
    } finally {
      setSubmittingReview(false);
    }
  }

  const categoryKeys: Array<CategorySlug | "all"> = [
    "all",
    "winter-cakes",
    "signature-cakes",
    "pastry",
    "singara-somocha",
    "food-processing",
  ];

  return (
    <div className="min-h-screen overflow-x-clip pb-24 md:pb-0">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#f1e4d8] bg-[#fffbf5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
            <img
              src="/cakeberry-logo.jpg?v=3"
              alt="RukuCakeBerry Logo"
              width={44}
              height={44}
              className="h-9 w-9 sm:h-11 sm:w-11 shrink-0 rounded-full object-cover shadow-sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="cb-brand-animate truncate text-sm sm:text-lg font-extrabold tracking-tight leading-tight">
                  {BRAND_INFO.name}
                </span>
                <span className="hidden sm:inline-flex shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-[#9f1239]">
                  {locale === "bn" ? BRAND_INFO.ownerBn : BRAND_INFO.ownerEn}
                </span>
              </div>
              <p className="truncate text-[10px] leading-tight text-[#6b5349]">
                {locale === "bn" ? BRAND_INFO.sloganBn : BRAND_INFO.sloganBanglish}
                <span className="hidden sm:inline"> • {BRAND_INFO.websiteDomain}</span>
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-sm font-semibold text-[#2d1810]">
            <a href="#menu" className="hover:text-[#9f1239]">
              {t.navMenu}
            </a>
            <a href="#reviews" className="hover:text-[#9f1239]">
              {locale === "bn" ? "রিভিউ" : "Reviews"}
            </a>
            <a href="#agent" className="hover:text-[#9f1239]">
              {t.navAgent}
            </a>
            <a href="#track" className="hover:text-[#9f1239]">
              {t.navTrack}
            </a>
            <Link
              href="/certificates"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-950 transition hover:border-[#9f1239] hover:bg-amber-100"
            >
              <Award className="h-3.5 w-3.5 text-amber-700" />
              {locale === "bn" ? "সার্টিফিকেট" : "Certificates"}
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#f1e4d8] bg-white px-2.5 py-1 text-xs font-semibold hover:border-[#9f1239] hover:text-[#9f1239]"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              {t.navAdmin}
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Mobile Certificates Quick Button */}
            <Link
              href="/certificates"
              className="inline-flex md:hidden items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-950"
            >
              <Award className="h-3.5 w-3.5 text-amber-700" />
              <span className="hidden xs:inline">{locale === "bn" ? "সনদ" : "Certs"}</span>
            </Link>
            {/* Bilingual Switcher */}
            <div className="flex items-center rounded-lg border border-[#f1e4d8] bg-white p-0.5 text-[10px] sm:text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => toggleLocale("bn")}
                className={`rounded-md px-1.5 sm:px-2 py-0.5 transition ${
                  locale === "bn"
                    ? "bg-[#9f1239] text-white"
                    : "text-[#6b5349] hover:text-[#2d1810]"
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => toggleLocale("en")}
                className={`rounded-md px-1.5 sm:px-2 py-0.5 transition ${
                  locale === "en"
                    ? "bg-[#9f1239] text-white"
                    : "text-[#6b5349] hover:text-[#2d1810]"
                }`}
              >
                EN
              </button>
            </div>

            {/* Cart Button */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-1 sm:gap-1.5 rounded-lg bg-[#9f1239] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#be123c]"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">৳{subtotalBdt}</span>
              {cartCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-300 px-1 text-[10px] font-bold text-[#2d1810]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Bilingual Announcement Marquee */}
      <div className="cb-marquee-wrap overflow-hidden border-b border-[#7c112f] bg-[#9f1239] py-1.5 text-xs font-medium text-[#fffbf5]">
        <div className="cb-marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center gap-8 px-4">
              <span>
                {locale === "bn"
                  ? "🎂 RukuCakeBerry — প্রতিটি কামড়ে মিষ্টি ভালোবাসা (www.rukucakeberry.com)"
                  : "🎂 RukuCakeBerry — Protiti kamore misty valobasa (www.rukucakeberry.com)"}
              </span>
              <span className="text-amber-300">•</span>
              <span>
                {locale === "bn"
                  ? "❄️ শীতের স্পেশাল কেক, লবঙ্গ লতিকা ও বাটার পাউন্ড কেক স্লাইস"
                  : "❄️ Winter Cakes, Lobongo Lotika & Golden Pound Cake Slices"}
              </span>
              <span className="text-amber-300">•</span>
              <span>
                {locale === "bn"
                  ? "🥟 গরম মচমচে আলু-কলিজা সিঙ্গারা, চিকেন-বিফ সমুচা ও হোমমেড ডোনাট"
                  : "🥟 Crispy Singara, Chicken & Beef Somocha, Rolls & Homemade Donuts"}
              </span>
              <span className="text-amber-300">•</span>
              <span>
                {locale === "bn"
                  ? "🚚 ক্যাশ অন ডেলিভারি (COD) • ১,২০০৳+ অর্ডারে ফ্রি ডেলিভারি"
                  : "🚚 Cash on Delivery (COD) • Free Delivery on ৳1,200+ Orders"}
              </span>
              <span className="text-amber-300">•</span>
              <span>
                {locale === "bn"
                  ? "📘 ফেসবুক পেজ (RukuCakeBerry) ও www.rukucakeberry.com থেকে 31টি আইটেম অর্ডার করুন"
                  : "📘 Order all 31 homemade items via RukuCakeBerry & www.rukucakeberry.com"}
              </span>
              <span className="text-amber-300">•</span>
            </div>
          ))}
        </div>
      </div>

      {/* Facebook Page Arrival Banner */}
      {fbContext.fromFacebook && (
        <div className="border-b border-blue-200 bg-gradient-to-r from-blue-600 to-indigo-700 text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <Facebook className="h-4 w-4 shrink-0" />
              <span className="font-bold">{t.fbBannerTitle}</span>
              <span className="opacity-95">{t.fbBannerSubtitle}</span>
            </div>
            {fbContext.campaign && (
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                Campaign: {fbContext.campaign}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Featured Top Carousel */}
      <HeroCarousel
        locale={locale}
        products={products}
        onAddProduct={(p) => addToCart(p)}
        onSelectCategory={(cat) => setSelectedCategory(cat)}
      />

      {/* Hero Section */}
      <section className="cb-pattern-bg border-b border-[#f1e4d8]">
        <div className="mx-auto grid max-w-7xl gap-4 sm:gap-5 px-3 sm:px-4 py-4 md:grid-cols-12 md:py-5 items-center">
          <div className="md:col-span-7 min-w-0 space-y-3">
            <div className="flex items-center gap-3 sm:gap-4">
              <img
                src="/cakeberry-logo.jpg?v=3"
                alt="RukuCakeBerry Homemade Bakery & Foods"
                width={112}
                height={112}
                className="h-16 w-16 sm:h-24 sm:w-24 md:h-28 md:w-28 shrink-0 rounded-full object-cover shadow-md"
              />
              <div className="min-w-0 space-y-1.5 sm:space-y-2">
                <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] font-semibold text-[#9f1239]">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span className="truncate">{t.heroBadge}</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-bold leading-tight text-[#2d1810]">
                  <span className="cb-brand-animate font-extrabold">{BRAND_INFO.name}</span>
                  <span className="mt-0.5 sm:mt-1 block text-sm sm:text-lg font-semibold text-[#9f1239]">
                    {t.heroTitle}
                  </span>
                </h1>
              </div>
            </div>
            <p className="max-w-2xl text-xs sm:text-base text-[#6b5349] leading-relaxed">
              {t.heroSubtitle}
            </p>

            <div className="flex flex-wrap gap-2 sm:gap-2.5">
              <a
                href="#menu"
                className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl bg-[#9f1239] px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition hover:bg-[#be123c]"
              >
                <ShoppingBag className="h-4 w-4" />
                {t.ctaOrderNow}
              </a>
              <a
                href="#agent"
                className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl border border-[#f1e4d8] bg-white px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#2d1810] transition hover:border-[#9f1239] hover:text-[#9f1239]"
              >
                <Bot className="h-4 w-4 text-[#9f1239]" />
                {t.ctaAskAgent}
              </a>
              <Link
                href="/admin"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-blue-900 transition hover:bg-blue-100"
              >
                <Facebook className="h-4 w-4" />
                {locale === "bn" ? "ফেসবুক ও অটোমেশন হাব" : "FB & Automation Hub"}
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5 text-[11px] text-[#6b5349]">
              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 border border-[#f1e4d8]">
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                {t.codBadge}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 border border-[#f1e4d8]">
                <Smartphone className="h-3 w-3 text-[#9f1239]" />
                {t.mobileAppBadge}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 border border-[#f1e4d8]">
                <Globe className="h-3 w-3 text-blue-600" />
                {locale === "bn" ? "31টি ফ্রেশ আইটেম" : "31 Homemade Items"}
              </span>
            </div>
          </div>

          {/* Right Highlight Card (100% full width/height + CakeBerry color-matched) */}
          <div className="md:col-span-5 h-full w-full min-w-0">
            <div className="flex h-full w-full flex-col justify-between rounded-3xl border border-[#9f1239]/30 bg-gradient-to-br from-[#9f1239] via-[#7c112f] to-[#2d1810] p-3.5 sm:p-4 text-[#fffbf5] shadow-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3 py-0.5 text-[11px] font-bold text-[#2d1810] shadow-xs">
                  <Snowflake className="h-3 w-3" />
                  {locale === "bn" ? "শীতের স্পেশাল কালেকশন" : "Winter Special Highlights"}
                </span>
                <span className="text-[11px] font-semibold text-rose-200">
                  {BRAND_INFO.facebookPageHandle}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                {products
                  .filter((p) => p.isWinterSpecial && p.isFeatured)
                  .slice(0, 4)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => addToCart(item)}
                      className="group min-w-0 flex flex-col justify-between rounded-2xl border border-white/15 bg-white/10 p-2.5 text-left backdrop-blur-xs transition hover:border-amber-300/70 hover:bg-white/20"
                    >
                      <div className="text-xs font-bold text-white line-clamp-2 group-hover:text-amber-200">
                        {locale === "bn" ? item.nameBn : item.nameEn}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="text-sm font-bold text-amber-300">
                          ৳{item.priceBdt}
                        </span>
                        <span className="rounded-md bg-amber-300 px-1.5 py-0.5 text-[10px] font-bold text-[#2d1810] group-hover:bg-white">
                          + {locale === "bn" ? "যোগ" : "Add"}
                        </span>
                      </div>
                    </button>
                  ))}
              </div>
              <p className="text-[11px] text-rose-100/85">{t.installPwaHint}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Main 31-Item Menu Section */}
      <section id="menu" className="mx-auto max-w-7xl px-3 sm:px-4 py-4">
        <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg sm:text-2xl font-bold text-[#2d1810]">
              {locale === "bn"
                ? "RukuCakeBerry-এর 31টি স্পেশাল আইটেম"
                : "RukuCakeBerry 31-Item Signature Menu"}
            </h2>
            <p className="text-xs sm:text-sm text-[#6b5349]">
              {locale === "bn"
                ? "শীতের কেক, পেস্ট্রি, গরম সিঙ্গারা-সমুচা ও ঘরোয়া ফুড প্রসেসিং"
                : "Winter cakes, fresh pastries, hot singara & somocha, and food processing staples"}
            </p>
          </div>

          <div className="flex w-full flex-col sm:flex-row sm:items-center gap-2 md:w-auto">
            <div className="relative w-full sm:w-64 lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b5349]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-xl border border-[#f1e4d8] bg-white py-2 pl-9 pr-4 text-sm outline-none focus:border-[#9f1239]"
              />
            </div>

            <button
              type="button"
              onClick={() => setWinterOnly((prev) => !prev)}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                winterOnly
                  ? "border-amber-500 bg-amber-100 text-amber-950"
                  : "border-[#f1e4d8] bg-white text-[#2d1810] hover:border-amber-400"
              }`}
            >
              <Snowflake className="h-3.5 w-3.5" />
              {t.winterOnly}
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1.5">
          {categoryKeys.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition ${
                  active
                    ? "bg-[#9f1239] text-white shadow-sm"
                    : "border border-[#f1e4d8] bg-white text-[#2d1810] hover:border-[#9f1239]"
                }`}
              >
                {CATEGORY_LABELS[cat][locale]}
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        <div className="grid gap-3.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredProducts.map((product) => {
            const inCart = cart.find((i) => i.product.id === product.id);
            return (
              <article
                key={product.id}
                className="flex min-w-0 flex-col justify-between rounded-3xl border border-[#f1e4d8] bg-white p-3.5 sm:p-4 cb-card-shadow transition hover:-translate-y-0.5"
              >
                <div>
                  <div className="relative overflow-hidden rounded-2xl border border-[#f1e4d8] bg-[#fffbf5]">
                    <img
                      src={`${product.imageUrl ?? `/products/${product.id}.jpg`}?v=2`}
                      alt={locale === "bn" ? product.nameBn : product.nameEn}
                      loading="lazy"
                      className="aspect-[4/3] sm:aspect-square w-full object-contain bg-[#fffbf5] transition duration-300 hover:scale-[1.03]"
                    />
                    {product.isWinterSpecial && (
                      <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-amber-100/95 px-2.5 py-1 text-[10px] font-bold text-amber-900 border border-amber-300">
                        <Snowflake className="h-3 w-3" />
                        {locale === "bn" ? "শীতের স্পেশাল" : "Winter"}
                      </span>
                    )}
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-[#6b5349] border border-[#f1e4d8]">
                      {locale === "bn" ? product.unitLabelBn : product.unitLabelEn}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#9f1239]">
                      {CATEGORY_LABELS[product.category][locale]}
                    </div>
                    <h3 className="text-base font-bold text-[#2d1810] leading-snug">
                      {locale === "bn" ? product.nameBn : product.nameEn}
                    </h3>

                    {/* Rating, Reviews & Sold Count */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => openReviews(product)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 font-semibold text-amber-900 border border-amber-200 transition hover:bg-amber-100"
                      >
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        <span>{product.rating.toFixed(1)}</span>
                        <span className="text-amber-800/80">
                          ({product.reviewCount})
                        </span>
                        <span className="ml-0.5 underline decoration-amber-500/60">
                          {locale === "bn" ? "রিভিউ দিন" : "Review"}
                        </span>
                      </button>

                      <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 font-semibold text-[#9f1239]">
                        <Flame className="h-3 w-3 text-[#be123c]" />
                        {product.soldCount} {locale === "bn" ? "বিক্রি" : "sold"}
                      </span>
                    </div>

                    <p className="text-xs text-[#6b5349] line-clamp-2">
                      {locale === "bn" ? product.descriptionBn : product.descriptionEn}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#f1e4d8] pt-3">
                  <div>
                    <div className="text-lg font-bold text-[#9f1239]">
                      ৳{product.priceBdt}
                    </div>
                    <div className="text-[11px] text-[#6b5349]">
                      {locale === "bn"
                        ? `স্টক: ${product.stock}টি`
                        : `Stock: ${product.stock}`}
                    </div>
                  </div>

                  {inCart ? (
                    <div className="flex items-center gap-1.5 rounded-xl border border-[#9f1239] bg-rose-50 px-2 py-1">
                      <button
                        type="button"
                        onClick={() => updateQty(product.id, -1)}
                        className="rounded-lg p-1 text-[#9f1239] hover:bg-rose-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-5 text-center text-xs font-bold text-[#2d1810]">
                        {inCart.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(product.id, 1)}
                        className="rounded-lg p-1 text-[#9f1239] hover:bg-rose-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => addToCart(product)}
                      className="rounded-xl bg-[#9f1239] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#be123c] disabled:bg-stone-300"
                    >
                      {product.stock > 0 ? t.addToCart : t.outOfStock}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Customer Reviews & Rating Section */}
      <CustomerReviewsSection
        locale={locale}
        products={products}
        onProductUpdated={(updated) =>
          setProducts((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          )
        }
      />

      {/* Agentic AI & Order Tracking Section */}
      <section className="mx-auto grid max-w-7xl gap-5 sm:gap-6 px-3 sm:px-4 py-6 sm:py-8 lg:grid-cols-12">
        <div id="agent" className="min-w-0 lg:col-span-7">
          <AgentChatPanel
            locale={locale}
            onAddProduct={(p) => addToCart(p)}
            onAddQuickCombo={addQuickCombo}
            onOrderPlaced={async (order) => {
              setPlacedOrder(order);
              const prodRes = await fetch("/api/products");
              if (prodRes.ok) {
                const prodJson = await prodRes.json();
                setProducts(prodJson.products as Product[]);
              }
            }}
          />
        </div>

        <div id="track" className="min-w-0 lg:col-span-5 space-y-6">
          <OrderTrackingPanel
            locale={locale}
            autoTrackCode={placedOrder?.orderCode}
          />

          {/* Facebook & Mobile App Info Box */}
          <div className="rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-5">
            <div className="flex items-center gap-2 text-blue-900 font-bold">
              <Facebook className="h-5 w-5" />
              <span>
                {locale === "bn"
                  ? "ফেসবুক পেজ + মোবাইল অ্যাপ কানেকশন"
                  : "Facebook Page & Mobile App Bridge"}
              </span>
            </div>
            <p className="mt-2 text-xs text-blue-950/80 leading-relaxed">
              {locale === "bn"
                ? "ফেসবুক পেজ পোস্ট ও বুস্ট থেকে কাস্টমাররা সরাসরি এই ওয়েবসাইটে এসে অর্ডার করতে পারবেন। একই সাথে আমাদের Expo React Native মোবাইল অ্যাপও এই ব্যাকএন্ড API ব্যবহার করে।"
                : "Customers clicking your Facebook Page posts & boosted ads land directly on this web storefront with automatic campaign tracking, synced with our Expo React Native mobile app."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/?utm_source=facebook&utm_medium=boost&utm_campaign=winter-khejur-gur-2026&category=winter-cakes"
                className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {locale === "bn"
                  ? "FB ভিজিটর প্রিভিউ দেখুন"
                  : "Preview FB Ad Landing"}
              </Link>
              <Link
                href="/admin"
                className="rounded-xl border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-50"
              >
                {locale === "bn"
                  ? "রোকেয়া বেগমের অ্যাডমিন প্যানেল"
                  : "Open Owner Admin Hub"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-8 border-t border-[#f1e4d8] bg-[#2d1810] text-[#fffbf5]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/cakeberry-logo.jpg?v=3"
                alt="RukuCakeBerry Logo"
                className="h-12 w-12 rounded-full object-cover ring-2 ring-amber-300/60"
              />
              <div>
                <div className="cb-brand-animate-light text-lg font-extrabold">{BRAND_INFO.name}</div>
                <div className="text-[11px] text-rose-200/90">
                  {locale === "bn" ? BRAND_INFO.sloganBn : BRAND_INFO.sloganBanglish}
                </div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#e7d3c1]">
              {locale === "bn"
                ? "রোকেয়া বেগমের হাতে তৈরি শীতের স্পেশাল কেক, পেস্ট্রি, গরম সিঙ্গারা-সমুচা ও হাইজেনিক ফুড প্রসেসিং আইটেম।"
                : "Handcrafted winter cakes, fresh pastries, hot singara & somocha, and hygienic homemade food processing by Rokeya Begum."}
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
              <span>{locale === "bn" ? "উদ্যোক্তা: রোকেয়া বেগম" : "Founder: Rokeya Begum"}</span>
            </div>
          </div>

          {/* Menu Categories */}
          <div className="space-y-2.5 text-xs">
            <h4 className="text-sm font-bold text-white">
              {locale === "bn" ? "মেনু ক্যাটাগরি (31 আইটেম)" : "Menu Categories (31 Items)"}
            </h4>
            <ul className="space-y-1.5 text-[#e7d3c1]">
              <li>
                <a
                  href="#menu"
                  onClick={() => setSelectedCategory("winter-cakes")}
                  className="hover:text-amber-300 transition"
                >
                  {CATEGORY_LABELS["winter-cakes"][locale]}
                </a>
              </li>
              <li>
                <a
                  href="#menu"
                  onClick={() => setSelectedCategory("signature-cakes")}
                  className="hover:text-amber-300 transition"
                >
                  {CATEGORY_LABELS["signature-cakes"][locale]}
                </a>
              </li>
              <li>
                <a
                  href="#menu"
                  onClick={() => setSelectedCategory("pastry")}
                  className="hover:text-amber-300 transition"
                >
                  {CATEGORY_LABELS["pastry"][locale]}
                </a>
              </li>
              <li>
                <a
                  href="#menu"
                  onClick={() => setSelectedCategory("singara-somocha")}
                  className="hover:text-amber-300 transition"
                >
                  {CATEGORY_LABELS["singara-somocha"][locale]}
                </a>
              </li>
              <li>
                <a
                  href="#menu"
                  onClick={() => setSelectedCategory("food-processing")}
                  className="hover:text-amber-300 transition"
                >
                  {CATEGORY_LABELS["food-processing"][locale]}
                </a>
              </li>
            </ul>
          </div>

          {/* Facebook & Owner Hub */}
          <div className="space-y-2.5 text-xs">
            <h4 className="text-sm font-bold text-white">
              {locale === "bn" ? "ফেসবুক ও স্মার্ট সিস্টেম" : "Facebook & Smart Tools"}
            </h4>
            <ul className="space-y-1.5 text-[#e7d3c1]">
              <li>
                <a href="#agent" className="hover:text-amber-300 transition">
                  {t.navAgent}
                </a>
              </li>
              <li>
                <a href="#track" className="hover:text-amber-300 transition">
                  {t.navTrack}
                </a>
              </li>
              <li>
                <Link href="/certificates" className="hover:text-amber-300 transition">
                  {locale === "bn" ? "সার্টিফিকেট ও স্বীকৃতি" : "Certificates & Credentials"}
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-amber-300 transition">
                  {locale === "bn" ? "মালিক ও অটোমেশন প্যানেল" : "Owner & Automation Hub"}
                </Link>
              </li>
              <li>
                <Link
                  href="/?utm_source=facebook&utm_medium=boost&utm_campaign=winter-khejur-gur-2026&category=winter-cakes"
                  className="hover:text-amber-300 transition"
                >
                  {locale === "bn" ? "ফেসবুক পেজ: " : "Facebook Page: "}
                  {BRAND_INFO.facebookPageHandle}
                </Link>
              </li>
              <li>
                <a
                  href="/api/facebook/catalog"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-amber-300 transition"
                >
                  {locale === "bn" ? "মেটা ক্যাটালগ ফিড (JSON)" : "Meta Catalog Feed (JSON)"}
                </a>
              </li>
            </ul>
          </div>

          {/* Delivery & App Info */}
          <div className="space-y-2.5 text-xs">
            <h4 className="text-sm font-bold text-white">
              {locale === "bn" ? "ডেলিভারি ও মোবাইল অ্যাপ" : "Delivery & Mobile App"}
            </h4>
            <div className="rounded-2xl bg-white/10 p-3.5 space-y-1.5 text-[#f5e6d8]">
              <div className="font-semibold text-amber-200">
                ✓ {t.codBadge}
              </div>
              <div>
                {locale === "bn"
                  ? `ডেলিভারি চার্জ: ৳${BRAND_INFO.deliveryFeeBdt} (৳${BRAND_INFO.freeDeliveryThresholdBdt}+ অর্ডারে ফ্রি)`
                  : `Delivery: ৳${BRAND_INFO.deliveryFeeBdt} (Free on ৳${BRAND_INFO.freeDeliveryThresholdBdt}+)`}
              </div>
              <div className="text-[11px] text-[#e7d3c1]">
                🌐{" "}
                <a
                  href={BRAND_INFO.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-amber-200 hover:underline"
                >
                  {BRAND_INFO.websiteDomain}
                </a>
              </div>
              <div className="text-[11px] text-[#e7d3c1]">
                {locale === "bn"
                  ? "ওয়েবসাইট, PWA এবং Expo মোবাইল অ্যাপ একসাথে সংযুক্ত।"
                  : "Synced across Web, Installable PWA & Expo Mobile App."}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 bg-[#21110b]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-[11px] text-[#d6c2b4]">
            <span>
              © {new Date().getFullYear()} {BRAND_INFO.name} ({BRAND_INFO.websiteDomain}) —{" "}
              {locale === "bn" ? BRAND_INFO.ownerBn : BRAND_INFO.ownerEn}.{" "}
              {locale === "bn" ? "সর্বস্বত্ব সংরক্ষিত।" : "All rights reserved."}
            </span>
            <span className="text-rose-200 font-medium">
              {locale === "bn" ? BRAND_INFO.sloganBn : BRAND_INFO.sloganEn}
            </span>
          </div>
        </div>
      </footer>

      {/* Slide-over Cart & COD Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-[#fffbf5] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#f1e4d8] bg-white px-4 sm:px-5 py-3.5 sm:py-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#2d1810]">{t.cartTitle}</h3>
                <p className="text-xs text-[#6b5349]">{t.codBadge}</p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
                className="rounded-xl p-2 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 sm:space-y-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {placedOrder && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    {t.orderSuccessTitle}
                  </div>
                  <div className="mt-2 text-xs space-y-1">
                    <div>
                      {t.orderSuccessCode}:{" "}
                      <span className="font-bold">{placedOrder.orderCode}</span>
                    </div>
                    <div>
                      {t.total}: ৳{placedOrder.totalBdt} (COD)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      document
                        .getElementById("track")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="mt-3 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    {locale === "bn" ? "লাইভ অর্ডার ট্র্যাক করুন →" : "Track Order Live →"}
                  </button>
                </div>
              )}

              {cart.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#f1e4d8] bg-white p-8 text-center text-sm text-[#6b5349]">
                  {t.emptyCart}
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {cart.map(({ product, quantity }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#f1e4d8] bg-white p-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-[#2d1810]">
                            {locale === "bn" ? product.nameBn : product.nameEn}
                          </div>
                          <div className="text-xs text-[#9f1239] font-semibold">
                            ৳{product.priceBdt} × {quantity} = ৳
                            {product.priceBdt * quantity}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, -1)}
                            className="rounded-lg border border-[#f1e4d8] p-1"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-bold">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, 1)}
                            className="rounded-lg border border-[#f1e4d8] p-1"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, -quantity)}
                            className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Totals */}
                  <div className="rounded-2xl border border-[#f1e4d8] bg-white p-4 text-sm space-y-2">
                    <div className="flex justify-between text-[#6b5349]">
                      <span>{t.subtotal}</span>
                      <span>৳{subtotalBdt}</span>
                    </div>
                    <div className="flex justify-between text-[#6b5349]">
                      <span>{t.deliveryFee}</span>
                      <span>
                        {deliveryFeeBdt === 0 ? "FREE" : `৳${deliveryFeeBdt}`}
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-800">{t.freeDeliveryNote}</div>
                    <div className="flex justify-between border-t border-[#f1e4d8] pt-2 text-base font-bold text-[#2d1810]">
                      <span>{t.total}</span>
                      <span className="text-[#9f1239]">৳{totalBdt}</span>
                    </div>
                  </div>

                  {/* COD Checkout Form */}
                  <form onSubmit={handleCheckoutSubmit} className="space-y-3">
                    <h4 className="text-sm font-bold text-[#2d1810]">
                      {t.checkoutTitle}
                    </h4>
                    {orderError && (
                      <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200">
                        {orderError}
                      </div>
                    )}
                    <input
                      required
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={t.customerName}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#9f1239]"
                    />
                    <input
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t.phone}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#9f1239]"
                    />
                    <input
                      required
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder={t.area}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#9f1239]"
                    />
                    <textarea
                      required
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={t.address}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#9f1239]"
                    />
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t.notes}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#9f1239]"
                    />
                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="w-full rounded-2xl bg-[#9f1239] py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#be123c] disabled:opacity-60"
                    >
                      {submittingOrder ? "..." : t.placeOrderCod}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Product Reviews Modal */}
      {reviewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#f1e4d8] bg-[#fffbf5] p-4 sm:p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#f1e4d8] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#2d1810]">
                  {locale === "bn" ? reviewProduct.nameBn : reviewProduct.nameEn}
                </h3>
                <div className="mt-1 flex items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    {reviewProduct.rating.toFixed(1)} ({reviewProduct.reviewCount}{" "}
                    {locale === "bn" ? "রিভিউ" : "reviews"})
                  </span>
                  <span className="font-semibold text-[#9f1239]">
                    • {reviewProduct.soldCount} {locale === "bn" ? "বিক্রি হয়েছে" : "sold"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReviewProduct(null)}
                className="rounded-xl p-1.5 hover:bg-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {reviewsLoading ? (
                <p className="text-xs text-[#6b5349]">...</p>
              ) : reviews.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#f1e4d8] bg-white p-3 text-xs text-[#6b5349]">
                  {locale === "bn"
                    ? "এই আইটেমের প্রথম কাস্টমার রিভিউ দিন!"
                    : "Be the first to leave a written review for this item!"}
                </div>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-[#f1e4d8] bg-white p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-[#2d1810]">
                      <span>{rev.reviewerName}</span>
                      <span className="text-amber-600">{"★".repeat(rev.rating)}</span>
                    </div>
                    <p className="mt-1 text-[#6b5349]">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-2.5 border-t border-[#f1e4d8] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#2d1810]">
                  {locale === "bn" ? "আপনার রিভিউ লিখুন" : "Write a Review"}
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="p-0.5"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          star <= reviewRating
                            ? "fill-amber-400 text-amber-500"
                            : "text-stone-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                required
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder={locale === "bn" ? "আপনার নাম" : "Your Name"}
                className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
              <textarea
                required
                rows={2}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={
                  locale === "bn"
                    ? "স্বাদ এবং মান কেমন লেগেছে লিখুন..."
                    : "Share your experience with taste & quality..."
                }
                className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full rounded-xl bg-[#9f1239] py-2.5 text-xs font-bold text-white hover:bg-[#be123c] disabled:opacity-60"
              >
                {submittingReview
                  ? "..."
                  : locale === "bn"
                  ? "রিভিউ জমা দিন"
                  : "Submit Review"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Mobile PWA Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#f1e4d8] bg-white/95 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-[10px] sm:text-[11px] font-semibold text-[#6b5349] backdrop-blur md:hidden">
        <a href="#" className="flex flex-col items-center gap-0.5 text-[#9f1239]">
          <Home className="h-4 w-4" />
          <span>{t.navHome}</span>
        </a>
        <a href="#menu" className="flex flex-col items-center gap-0.5">
          <ShoppingBag className="h-4 w-4" />
          <span>{locale === "bn" ? "মেনু" : "Menu"}</span>
        </a>
        <a href="#agent" className="flex flex-col items-center gap-0.5">
          <Bot className="h-4 w-4" />
          <span>{locale === "bn" ? "AI" : "Agent"}</span>
        </a>
        <Link href="/admin" className="flex flex-col items-center gap-0.5">
          <LayoutDashboard className="h-4 w-4" />
          <span>{locale === "bn" ? "মালিক" : "Admin"}</span>
        </Link>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[#9f1239]"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>
            {locale === "bn" ? "কার্ট" : "Cart"} ({cartCount})
          </span>
        </button>
      </nav>
    </div>
  );
}
