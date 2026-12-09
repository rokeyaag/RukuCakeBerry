"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Facebook,
  KeyRound,
  LogOut,
  Package,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { BRAND_INFO, CATEGORY_LABELS, ORDER_STATUS_LABELS } from "@/lib/i18n";
import type {
  AutomationLog,
  CategorySlug,
  FacebookAutoPostResult,
  FacebookCampaign,
  Locale,
  Order,
  OrderStatus,
  Product,
} from "@/lib/types";
import { OwnerCopilotPanel } from "./OwnerCopilotPanel";
import { PasswordInput } from "./PasswordInput";
import { ProductUploadStudio } from "./ProductUploadStudio";

interface AutomationMetrics {
  totalOrders: number;
  totalRevenueBdt: number;
  facebookOrders: number;
  lowStockCount: number;
  totalProducts: number;
}

export function AdminDashboard({
  initialUsername = "rokeya",
  initialUsingStarterPassword = false,
  initialUsingStarterPin = false,
}: {
  initialUsername?: string;
  initialUsingStarterPassword?: boolean;
  initialUsingStarterPin?: boolean;
}) {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("bn");
  const [ownerUsername, setOwnerUsername] = useState(initialUsername);
  const [usingStarterPassword, setUsingStarterPassword] = useState(
    initialUsingStarterPassword
  );
  const [usingStarterPin, setUsingStarterPin] = useState(
    initialUsingStarterPin
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [campaigns, setCampaigns] = useState<FacebookCampaign[]>([]);
  const [logs, setLogs] = useState<AutomationLog[]>([]);
  const [metrics, setMetrics] = useState<AutomationMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const [fbCategory, setFbCategory] = useState<CategorySlug | "all">("winter-cakes");
  const [fbBudget, setFbBudget] = useState(400);
  const [generatingFb, setGeneratingFb] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [postingProductId, setPostingProductId] = useState<string | null>(null);
  const [externalAutoPostResult, setExternalAutoPostResult] =
    useState<FacebookAutoPostResult | null>(null);

  // Security & password update state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState(initialUsername);
  const [newPassword, setNewPassword] = useState("");
  const [pinCurrentPassword, setPinCurrentPassword] = useState("");
  const [newTwoStepPin, setNewTwoStepPin] = useState("");
  const [savingPin, setSavingPin] = useState(false);
  const [savingSecurity, setSavingSecurity] = useState(false);
  const [securityMsg, setSecurityMsg] = useState<string | null>(null);
  const [securityErr, setSecurityErr] = useState<string | null>(null);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [teamUsers, setTeamUsers] = useState<
    Array<{
      id: string;
      username: string;
      fullName: string;
      role: string;
      contact: string;
    }>
  >([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, prodRes, autoRes, secRes] = await Promise.all([
        fetch("/api/orders"),
        fetch("/api/products?includeInactive=true"),
        fetch("/api/automation"),
        fetch("/api/auth/security"),
      ]);
      if (ordRes.status === 401 || autoRes.status === 401) {
        router.refresh();
        return;
      }
      const ordJson = await ordRes.json();
      const prodJson = await prodRes.json();
      const autoJson = await autoRes.json();
      const secJson = secRes.ok ? await secRes.json() : null;

      setOrders((ordJson.orders ?? []) as Order[]);
      setProducts((prodJson.products ?? []) as Product[]);
      setCampaigns((autoJson.campaigns ?? []) as FacebookCampaign[]);
      setLogs((autoJson.logs ?? []) as AutomationLog[]);
      setMetrics((autoJson.metrics ?? null) as AutomationMetrics | null);
      if (secJson) {
        if (secJson.starterRecoveryCode) {
          setRecoveryCode(String(secJson.starterRecoveryCode));
        }
        setTeamUsers(secJson.users ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function changeOrderStatus(idOrCode: string, status: OrderStatus) {
    await fetch("/api/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idOrCode, status }),
    });
    await loadAll();
  }

  async function adjustProductStock(id: string, nextStock: number) {
    await fetch("/api/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, stock: Math.max(0, nextStock) }),
    });
    await loadAll();
  }

  async function generateFbCampaign() {
    setGeneratingFb(true);
    try {
      await fetch("/api/automation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_fb_campaign",
          targetCategory: fbCategory,
          budgetPerDayBdt: fbBudget,
        }),
      });
      await loadAll();
    } finally {
      setGeneratingFb(false);
    }
  }

  async function runDailyDigest() {
    await fetch("/api/automation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "run_daily_digest" }),
    });
    await loadAll();
  }

  async function autoPostExistingProduct(productId: string) {
    setPostingProductId(productId);
    try {
      const res = await fetch("/api/facebook/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, tone: "warm" }),
      });
      if (res.ok) {
        const result = (await res.json()) as FacebookAutoPostResult;
        setExternalAutoPostResult(result);
        await loadAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } finally {
      setPostingProductId(null);
    }
  }

  function copyCaption(id: string, text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  async function handleChangeCredentials(e: React.FormEvent) {
    e.preventDefault();
    setSavingSecurity(true);
    setSecurityMsg(null);
    setSecurityErr(null);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newUsername: newUsername.trim(),
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSecurityErr(data.error ?? "Update failed");
        return;
      }
      setOwnerUsername(data.username ?? ownerUsername);
      setUsingStarterPassword(false);
      setCurrentPassword("");
      setNewPassword("");
      setSecurityMsg(
        locale === "bn"
          ? `ইউজারনেম (${data.username}) ও নতুন পাসওয়ার্ড সুরক্ষিতভাবে সংরক্ষিত হয়েছে।`
          : `Credentials updated securely for ${data.username}.`
      );
    } catch {
      setSecurityErr("Network error while saving credentials.");
    } finally {
      setSavingSecurity(false);
    }
  }

  const statuses: OrderStatus[] = [
    "pending",
    "confirmed",
    "preparing",
    "out_for_delivery",
    "delivered",
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-[#fffbf5] pb-16">
      {/* Top Bar */}
      <header className="md:sticky md:top-0 z-30 border-b border-[#f1e4d8] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-3 sm:px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#f1e4d8] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#2d1810] hover:border-[#9f1239]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {locale === "bn" ? "স্টোরফ্রন্টে ফিরুন" : "Back to Store"}
              </span>
              <span className="sm:hidden">{locale === "bn" ? "মেনু" : "Store"}</span>
            </Link>
            <img
              src="/cakeberry-logo.jpg?v=2"
              alt="RukuCakeBerry Logo"
              className="h-10 w-10 sm:h-14 sm:w-14 shrink-0 rounded-full object-cover shadow-md"
            />
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-bold text-[#2d1810] leading-snug">
                {BRAND_INFO.name} —{" "}
                {locale === "bn"
                  ? "রোকেয়া বেগমের মালিক ও অটোমেশন প্যানেল"
                  : "Rokeya Begum's Owner & Automation Hub"}
              </h1>
              <p className="text-[11px] sm:text-xs text-[#6b5349] truncate">
                {locale === "bn"
                  ? "অর্ডার ম্যানেজমেন্ট • ফেসবুক বুস্ট ও ট্র্যাফিক • অটোমেশন লগ • 31 আইটেম স্টক"
                  : "COD Orders • Facebook Page Boosts • Automation Workflows • 31-Item Inventory"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
            <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-900">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              @{ownerUsername}
            </span>
            <div className="flex rounded-xl border border-[#f1e4d8] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLocale("bn")}
                className={`rounded-lg px-2.5 py-1 ${
                  locale === "bn" ? "bg-[#9f1239] text-white" : "text-[#6b5349]"
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLocale("en")}
                className={`rounded-lg px-2.5 py-1 ${
                  locale === "en" ? "bg-[#9f1239] text-white" : "text-[#6b5349]"
                }`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2d1810] px-3 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              {locale === "bn" ? "রিফ্রেশ" : "Refresh"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-[#9f1239] hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              {locale === "bn" ? "লগআউট" : "Logout"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 sm:space-y-8 px-3 sm:px-4 py-5 sm:py-8">
        {(usingStarterPassword || usingStarterPin) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                {locale === "bn"
                  ? "নিরাপত্তা সতর্কতা: আপনি এখনো প্রাথমিক পাসওয়ার্ড বা ৮-সংখ্যার পিন ব্যবহার করছেন। নিচের 'অ্যাকাউন্ট নিরাপত্তা' সেকশন থেকে নিজের নতুন পাসওয়ার্ড ও ৮-সংখ্যার ২য়-ধাপ পিন সেট করুন।"
                  : "Security notice: You are still using a starter password or 8-digit PIN. Please set your own password & 8-digit 2-step PIN below in Owner Account Security."}
              </span>
            </div>
            <a
              href="#owner-security"
              className="rounded-lg bg-amber-800 px-3 py-1 font-bold text-white hover:bg-amber-900"
            >
              {locale === "bn" ? "পাসওয়ার্ড ও পিন বদলান" : "Update Security"}
            </a>
          </div>
        )}
        {/* KPI Row */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#f1e4d8] bg-white p-4 cb-card-shadow">
            <div className="text-xs font-semibold text-[#6b5349]">
              {locale === "bn" ? "মোট অর্ডার (COD)" : "Total Orders (COD)"}
            </div>
            <div className="mt-1 text-2xl font-bold text-[#2d1810]">
              {metrics?.totalOrders ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-[#f1e4d8] bg-white p-4 cb-card-shadow">
            <div className="text-xs font-semibold text-[#6b5349]">
              {locale === "bn" ? "মোট বিক্রি" : "Total Revenue"}
            </div>
            <div className="mt-1 text-2xl font-bold text-[#9f1239]">
              ৳{metrics?.totalRevenueBdt ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
            <div className="text-xs font-semibold text-blue-900">
              {locale === "bn" ? "ফেসবুক থেকে অর্ডার" : "Facebook-Attributed Orders"}
            </div>
            <div className="mt-1 text-2xl font-bold text-blue-700">
              {metrics?.facebookOrders ?? 0}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="text-xs font-semibold text-amber-900">
              {locale === "bn" ? "মেনু আইটেম / লো স্টক" : "Menu Items / Low Stock"}
            </div>
            <div className="mt-1 text-2xl font-bold text-amber-800">
              {metrics?.totalProducts ?? 31} / {metrics?.lowStockCount ?? 0}
            </div>
          </div>
        </section>

        {/* Phase 3: Owner Operations Multi-Agent Copilot */}
        <OwnerCopilotPanel locale={locale} onActionExecuted={loadAll} />

        {/* Upload New Product + Agentic AI Facebook Auto-Poster */}
        <ProductUploadStudio
          locale={locale}
          onProductCreated={loadAll}
          externalAutoPostResult={externalAutoPostResult}
        />

        {/* Facebook Page Growth & Boost Hub */}
        <section className="rounded-3xl border border-blue-200 bg-white p-4 sm:p-6 cb-card-shadow space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-[#f1e4d8] pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white">
                <Facebook className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-[#2d1810]">
                  {locale === "bn"
                    ? "ফেসবুক পেজ পোস্টিং ও বুস্ট অটোমেশন"
                    : "Facebook Page Post & Boost Studio"}
                </h2>
                <p className="text-xs text-[#6b5349]">
                  {locale === "bn"
                    ? "পোস্ট ও বুস্ট লিংক তৈরি করুন — কাস্টমার ক্লিক করলেই সরাসরি ওয়েবপেজে আসবে এবং ক্লিক/অর্ডার ট্র্যাক হবে"
                    : "Generate bilingual FB posts with UTM links that funnel customers straight to RukuCakeBerry and track conversions"}
                </p>
              </div>
            </div>

            <a
              href="/api/facebook/catalog"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Meta Catalog JSON ({metrics?.totalProducts ?? 31} Items)
            </a>
          </div>

          {/* Generator Controls */}
          <div className="grid gap-3 rounded-2xl bg-[#fffbf5] p-3.5 sm:p-4 border border-[#f1e4d8] sm:flex sm:flex-wrap sm:items-end">
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-[#6b5349] mb-1">
                {locale === "bn" ? "ক্যাটাগরি বেছে নিন" : "Target Category"}
              </label>
              <select
                value={fbCategory}
                onChange={(e) =>
                  setFbCategory(e.target.value as CategorySlug | "all")
                }
                className="w-full sm:w-auto rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-sm"
              >
                {Object.entries(CATEGORY_LABELS).map(([slug, label]) => (
                  <option key={slug} value={slug}>
                    {label[locale]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6b5349] mb-1">
                {locale === "bn" ? "দৈনিক বুস্ট বাজেট (৳)" : "Daily Boost Budget (৳)"}
              </label>
              <input
                type="number"
                min={100}
                step={50}
                value={fbBudget}
                onChange={(e) => setFbBudget(Number(e.target.value))}
                className="w-full sm:w-36 rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={generatingFb}
              onClick={generateFbCampaign}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {locale === "bn"
                ? "নতুন FB বুস্ট পোস্ট তৈরি করুন"
                : "Generate FB Boost Campaign"}
            </button>
          </div>

          {/* Active Campaigns */}
          <div className="grid gap-4 md:grid-cols-2">
            {campaigns.map((camp) => {
              const captionText =
                locale === "bn" ? camp.captionBn : camp.captionEn;
              return (
                <div
                  key={camp.id}
                  className="min-w-0 rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] p-3.5 sm:p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#2d1810]">
                        {camp.title}
                      </div>
                      <div className="text-[11px] text-[#6b5349]">
                        Budget: ৳{camp.budgetPerDayBdt}/day • Clicks:{" "}
                        <strong>{camp.clicks}</strong> • Orders:{" "}
                        <strong className="text-emerald-700">
                          {camp.conversions}
                        </strong>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">
                      {camp.status}
                    </span>
                  </div>

                  <p className="whitespace-pre-line rounded-xl bg-white p-3 text-xs text-[#2d1810] border border-[#f1e4d8] [overflow-wrap:anywhere]">
                    {captionText}
                  </p>
                  <div className="text-[11px] text-blue-700 font-medium break-all">
                    {camp.hashtags}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        copyCaption(camp.id, `${captionText}\n\n${camp.hashtags}`)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#f1e4d8] bg-white px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
                    >
                      {copiedId === camp.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedId === camp.id
                        ? locale === "bn"
                          ? "কপি হয়েছে"
                          : "Copied"
                        : locale === "bn"
                        ? "পোস্ট কপি করুন"
                        : "Copy Post"}
                    </button>
                    <Link
                      href={camp.ctaUrl}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {locale === "bn" ? "লিংক টেস্ট করুন" : "Test Landing Link"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Orders + Automation Logs */}
        <section className="grid gap-5 sm:gap-6 lg:grid-cols-12">
          {/* COD Orders */}
          <div className="min-w-0 lg:col-span-7 rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-6 cb-card-shadow">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-[#9f1239]" />
                <h2 className="text-lg font-bold text-[#2d1810]">
                  {locale === "bn" ? "লাইভ COD অর্ডার কিউ" : "Live COD Orders"}
                </h2>
              </div>
              <span className="text-xs text-[#6b5349]">
                {orders.length} {locale === "bn" ? "টি অর্ডার" : "orders"}
              </span>
            </div>

            {orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#f1e4d8] p-6 text-center text-sm text-[#6b5349]">
                {locale === "bn"
                  ? "এখনো কোনো অর্ডার আসেনি। স্টোরফ্রন্ট থেকে একটি টেস্ট অর্ডার দিয়ে দেখুন!"
                  : "No orders yet. Place a test COD order from the storefront!"}
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] p-4 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-sm text-[#2d1810]">
                        {order.orderCode} • {order.customerName} ({order.phone})
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 font-semibold text-blue-900">
                          {order.sourceChannel}
                        </span>
                        <span className="font-bold text-[#9f1239]">
                          ৳{order.totalBdt} COD
                        </span>
                      </div>
                    </div>

                    <div className="text-[#6b5349]">
                      {order.area} — {order.address}
                    </div>
                    <div className="text-[#2d1810]">
                      {order.items
                        .map((i) => `${i.quantity}× ${i.nameEn}`)
                        .join(", ")}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {statuses.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => changeOrderStatus(order.orderCode, st)}
                          className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                            order.status === st
                              ? "bg-[#9f1239] text-white"
                              : "border border-[#f1e4d8] bg-white text-[#6b5349] hover:border-[#9f1239]"
                          }`}
                        >
                          {ORDER_STATUS_LABELS[st][locale]}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Automation Engine Logs */}
          <div className="min-w-0 lg:col-span-5 rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-6 cb-card-shadow">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-amber-600" />
                <h2 className="text-lg font-bold text-[#2d1810]">
                  {locale === "bn" ? "অটোমেশন ইঞ্জিন লগ" : "Automation Engine"}
                </h2>
              </div>
              <button
                type="button"
                onClick={runDailyDigest}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <Activity className="h-3.5 w-3.5" />
                {locale === "bn" ? "ডেইলি ডাইজেস্ট চালান" : "Run Digest"}
              </button>
            </div>

            <div className="max-h-[440px] space-y-2.5 overflow-y-auto pr-1">
              {logs.length === 0 ? (
                <p className="text-xs text-[#6b5349]">
                  {locale === "bn"
                    ? "অর্ডার বা ফেসবুক ক্যাম্পেইন চালালে অটোমেশন লগ এখানে দেখা যাবে।"
                    : "Automation executions (kitchen tickets, SMS/WhatsApp drafts, FB posts) appear here."}
                </p>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[#f1e4d8] bg-[#fffbf5] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#2d1810]">{log.title}</span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        {log.channel}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#6b5349] truncate">
                      {log.payloadJson}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* 31-Item Inventory Manager */}
        <section className="rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-6 cb-card-shadow">
          <h2 className="mb-4 text-lg font-bold text-[#2d1810]">
            {locale === "bn"
              ? `31টি প্রোডাক্ট ইনভেন্টরি (${products.length} টি)`
              : `31-Item Catalog & Stock Manager (${products.length})`}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] p-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-[#2d1810]">
                    {locale === "bn" ? p.nameBn : p.nameEn}
                  </div>
                  <div className="text-[#9f1239] font-semibold">৳{p.priceBdt}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={postingProductId === p.id}
                    onClick={() => autoPostExistingProduct(p.id)}
                    title={
                      locale === "bn"
                        ? "Agentic AI দিয়ে FB পোস্ট করুন"
                        : "AI Auto-Post to Facebook"
                    }
                    className="rounded-lg bg-blue-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {postingProductId === p.id ? "..." : "FB"}
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustProductStock(p.id, p.stock - 1)}
                    className="rounded-lg border border-[#f1e4d8] bg-white px-2 py-1 font-bold"
                  >
                    -
                  </button>
                  <span
                    className={`min-w-6 text-center font-bold ${
                      p.stock <= 5 ? "text-rose-700" : "text-[#2d1810]"
                    }`}
                  >
                    {p.stock}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjustProductStock(p.id, p.stock + 5)}
                    className="rounded-lg border border-[#f1e4d8] bg-white px-2 py-1 font-bold"
                  >
                    +5
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Owner Account Security & Password Change */}
        <section
          id="owner-security"
          className="rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-6 cb-card-shadow"
        >
          <div className="mb-4 flex items-center gap-3 border-b border-[#f1e4d8] pb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#2d1810] text-white">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#2d1810]">
                {locale === "bn"
                  ? "মালিক অ্যাকাউন্ট নিরাপত্তা ও পাসওয়ার্ড পরিবর্তন"
                  : "Owner Account Security & Password Settings"}
              </h2>
              <p className="text-xs text-[#6b5349]">
                {locale === "bn"
                  ? "আপনার মালিক প্যানেল ও অটোমেশন সিস্টেমের ইউজারনেম এবং পাসওয়ার্ড এখান থেকে পরিবর্তন করুন"
                  : "Update your owner login username and password stored securely with salted scrypt hashing"}
              </p>
            </div>
          </div>

          {securityMsg && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
              {securityMsg}
            </div>
          )}
          {securityErr && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900">
              {securityErr}
            </div>
          )}

          <form
            onSubmit={handleChangeCredentials}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                {locale === "bn" ? "মালিক ইউজারনেম" : "Owner Username"}
              </label>
              <input
                required
                minLength={3}
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                {locale === "bn" ? "বর্তমান পাসওয়ার্ড *" : "Current Password *"}
              </label>
              <PasswordInput
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                showLabel={locale === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password"}
                hideLabel={locale === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password"}
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                {locale === "bn" ? "নতুন পাসওয়ার্ড (৬+ অক্ষর) *" : "New Password (6+ chars) *"}
              </label>
              <PasswordInput
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                showLabel={locale === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password"}
                hideLabel={locale === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password"}
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
            <button
              type="submit"
              disabled={savingSecurity}
              className="rounded-xl bg-[#9f1239] px-4 py-2 text-xs font-bold text-white hover:bg-[#be123c] disabled:opacity-60"
            >
              {savingSecurity
                ? "..."
                : locale === "bn"
                ? "নতুন পাসওয়ার্ড সেভ করুন"
                : "Update Credentials"}
            </button>
          </form>

          {/* 8-Digit 2-Step Security PIN Update */}
          <div className="mt-6 border-t border-[#f1e4d8] pt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#2d1810]">
                  {locale === "bn"
                    ? "২-ধাপের ৮-সংখ্যার সিকিউরিটি পিন পরিবর্তন (8-Digit 2-Step PIN)"
                    : "2-Step Verification — 8-Digit Security PIN"}
                </h3>
                <p className="text-[11px] text-[#6b5349]">
                  {locale === "bn"
                    ? "লগইনের ২য় ধাপে ব্যবহৃত ঠিক ৮ সংখ্যার (0-9) গোপন পিন এখান থেকে বদলান"
                    : "Update the exact 8-digit numeric PIN required at Step 2 of every login"}
                </p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                {locale === "bn" ? "৮-সংখ্যা ২-ধাপ সক্রিয়" : "8-Digit 2-Step Active"}
              </span>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingPin(true);
                setSecurityMsg(null);
                setSecurityErr(null);
                try {
                  const res = await fetch("/api/auth/security", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "update_two_step_pin",
                      currentPassword: pinCurrentPassword,
                      newPin: newTwoStepPin,
                    }),
                  });
                  const d = await res.json();
                  if (!res.ok) {
                    setSecurityErr(d.error ?? "Could not update 8-digit PIN");
                    return;
                  }
                  setUsingStarterPin(false);
                  setPinCurrentPassword("");
                  setNewTwoStepPin("");
                  setSecurityMsg(
                    locale === "bn"
                      ? "নতুন ৮-সংখ্যার ২য়-ধাপ সিকিউরিটি পিন সফলভাবে সেভ হয়েছে!"
                      : "New 8-digit 2-step security PIN saved!"
                  );
                } catch {
                  setSecurityErr("Network error updating 8-digit PIN.");
                } finally {
                  setSavingPin(false);
                }
              }}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 items-end"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                  {locale === "bn" ? "বর্তমান পাসওয়ার্ড *" : "Current Password *"}
                </label>
                <PasswordInput
                  required
                  autoComplete="current-password"
                  value={pinCurrentPassword}
                  onChange={(e) => setPinCurrentPassword(e.target.value)}
                  showLabel={locale === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password"}
                  hideLabel={locale === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password"}
                  className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 text-xs outline-none focus:border-[#9f1239]"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs font-semibold text-[#2d1810]">
                  <label>
                    {locale === "bn"
                      ? "নতুন ৮-সংখ্যার পিন (0-9) *"
                      : "New 8-Digit PIN (0-9) *"}
                  </label>
                  <span className="font-mono text-[11px] text-[#9f1239]">
                    {newTwoStepPin.length}/8
                  </span>
                </div>
                <PasswordInput
                  required
                  inputMode="numeric"
                  pattern="\d{8}"
                  maxLength={8}
                  value={newTwoStepPin}
                  onChange={(e) =>
                    setNewTwoStepPin(e.target.value.replace(/\D/g, "").slice(0, 8))
                  }
                  placeholder="12345678"
                  showLabel={locale === "bn" ? "পিন দেখুন" : "Show PIN"}
                  hideLabel={locale === "bn" ? "পিন লুকান" : "Hide PIN"}
                  className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 font-mono text-xs tracking-widest outline-none focus:border-[#9f1239]"
                />
              </div>
              <button
                type="submit"
                disabled={savingPin || newTwoStepPin.length !== 8}
                className="sm:col-span-2 lg:col-span-1 rounded-xl bg-[#2d1810] px-4 py-2 text-xs font-bold text-white hover:bg-[#4a291b] disabled:opacity-50"
              >
                {savingPin
                  ? "..."
                  : locale === "bn"
                  ? "৮-সংখ্যার পিন সেভ করুন"
                  : "Save 8-Digit PIN"}
              </button>
            </form>
          </div>

          {/* Recovery Code + Team List */}
          <div className="mt-6 border-t border-[#f1e4d8] pt-5">
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-blue-950">
                  {locale === "bn"
                    ? "পাসওয়ার্ড রিসেট রিকভারি কোড"
                    : "Password Reset Recovery Code"}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch("/api/auth/security", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "rotate_recovery" }),
                    });
                    const d = await r.json();
                    if (d.recoveryCode) setRecoveryCode(String(d.recoveryCode));
                  }}
                  className="rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-900 hover:bg-blue-100"
                >
                  {locale === "bn" ? "নতুন রিকভারি কোড" : "Generate New"}
                </button>
              </div>
              <p className="text-[11px] text-blue-900/80">
                {locale === "bn"
                  ? "পাসওয়ার্ড ভুলে গেলে 'পাসওয়ার্ড রিসেট' ট্যাবে এই কোড দিয়ে পাসওয়ার্ড পুনরুদ্ধার করা যাবে:"
                  : "Save this code safely — use it in the Reset Password tab if you ever forget your password:"}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2">
                <span className="min-w-0 break-all font-mono font-bold text-[#2d1810]">
                  {recoveryCode ??
                    (locale === "bn"
                      ? "নতুন কোড তৈরি করতে ডানে ক্লিক করুন"
                      : "Click Generate New to view a fresh code")}
                </span>
                {recoveryCode && (
                  <button
                    type="button"
                    onClick={() => copyCaption("rec-code", recoveryCode)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1 text-[10px] font-bold text-white"
                  >
                    {copiedId === "rec-code" ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedId === "rec-code" ? "Copied" : "Copy"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {teamUsers.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-[#6b5349]">
              <span className="font-bold text-[#2d1810]">
                {locale === "bn" ? "নিবন্ধিত অ্যাকাউন্ট:" : "Registered Accounts:"}
              </span>
              {teamUsers.map((u) => (
                <span
                  key={u.id}
                  className="rounded-full border border-[#f1e4d8] bg-[#fffbf5] px-2.5 py-0.5 font-semibold text-[#2d1810]"
                >
                  @{u.username} ({u.fullName} • {u.role})
                </span>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
