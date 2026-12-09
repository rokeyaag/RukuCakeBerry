"use client";

import { useState } from "react";
import {
  Bot,
  CheckCircle2,
  PackageSearch,
  Send,
  ShoppingBag,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";
import { ORDER_STATUS_LABELS, UI_TEXT } from "@/lib/i18n";
import type {
  AgentChatResponse,
  AgentOrderDraft,
  AgentRoleId,
  Locale,
  Order,
  Product,
} from "@/lib/types";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: AgentChatResponse;
}

const SAMPLE_PROMPTS: Record<Locale, string[]> = {
  bn: [
    "শীতের কেক কি কি আছে?",
    "2 pound chocolate cake koto?",
    "১,০০০ টাকায় কম্বো সাজেস্ট করুন",
    "১টা খেজুর গুড়ের কেক অর্ডার করো",
    "ফেসবুক বুস্ট পোস্ট লিখে দাও",
  ],
  en: [
    "Show me winter cakes",
    "2 pound chocolate birthday cake quote",
    "Suggest a snack & cake combo",
    "Order 1 Khejur Gur Cake",
    "Draft a Facebook boost post",
  ],
};

const AGENT_BADGE_STYLE: Record<AgentRoleId, string> = {
  supervisor: "border-purple-200 bg-purple-50 text-purple-900",
  menu_cake: "border-rose-200 bg-rose-50 text-[#9f1239]",
  order_checkout: "border-emerald-200 bg-emerald-50 text-emerald-900",
  facebook_growth: "border-blue-200 bg-blue-50 text-blue-900",
  owner_ops: "border-amber-200 bg-amber-50 text-amber-900",
};

export function AgentChatPanel({
  locale,
  onAddProduct,
  onAddQuickCombo,
  onOrderPlaced,
}: {
  locale: Locale;
  onAddProduct: (product: Product) => void;
  onAddQuickCombo: (items: Array<{ productId: string; quantity: number }>) => void;
  onOrderPlaced?: (order: Order) => void;
}) {
  const t = UI_TEXT[locale];
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<AgentOrderDraft | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftPhone, setDraftPhone] = useState("");
  const [draftArea, setDraftArea] = useState("Dhaka");
  const [draftAddress, setDraftAddress] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: "welcome",
      role: "assistant",
      text:
        locale === "bn"
          ? "আসসালামু আলাইকুম! আমি RukuCakeBerry-এর Multi-Agent AI টিম (Supervisor + Menu/Cake + Order & Checkout + Facebook Growth)। কেক/স্ন্যাকস খুঁজতে, কম্বো বানাতে, অর্ডার ট্র্যাক করতে অথবা চ্যাট থেকেই সরাসরি COD অর্ডার করতে লিখুন!"
          : "Welcome to RukuCakeBerry's Multi-Agent AI team (Supervisor + Menu/Cake + Order & Checkout + Facebook Growth)! Ask for items, custom cake quotes, order tracking, or place a COD order right inside chat.",
    },
  ]);

  async function sendPrompt(
    textToSend?: string,
    overrideDraft?: AgentOrderDraft | null
  ) {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;

    const history = turns
      .filter((turn) => turn.id !== "welcome")
      .slice(-8)
      .map((turn) => ({ role: turn.role, text: turn.text }));

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: "user",
      text: query,
    };
    setTurns((prev) => [...prev, userTurn]);
    if (!textToSend) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: query,
          history,
          pendingOrderDraft:
            overrideDraft !== undefined ? overrideDraft : pendingDraft,
        }),
      });
      const data = (await res.json()) as AgentChatResponse;

      if (data.placedOrder) {
        setPendingDraft(null);
        setDraftName("");
        setDraftPhone("");
        setDraftAddress("");
        onOrderPlaced?.(data.placedOrder);
      } else if (data.orderDraft) {
        setPendingDraft(data.orderDraft);
        if (data.orderDraft.customerName) setDraftName(data.orderDraft.customerName);
        if (data.orderDraft.phone) setDraftPhone(data.orderDraft.phone);
        if (data.orderDraft.area) setDraftArea(data.orderDraft.area);
        if (data.orderDraft.address) setDraftAddress(data.orderDraft.address);
      }

      setTurns((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: locale === "bn" ? data.replyBn : data.replyEn,
          response: data,
        },
      ]);
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          text:
            locale === "bn"
              ? "দুঃখিত, এই মুহূর্তে সংযোগে সমস্যা হচ্ছে। আবার চেষ্টা করুন।"
              : "Sorry, could not reach RukuCakeBerry AI right now.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleInlineDraftSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingDraft) return;
    const completedDraft: AgentOrderDraft = {
      ...pendingDraft,
      customerName: draftName.trim(),
      phone: draftPhone.trim(),
      area: draftArea.trim(),
      address: draftAddress.trim(),
      missingFields: [],
    };
    const summaryText =
      locale === "bn"
        ? `নাম: ${completedDraft.customerName}, ফোন: ${completedDraft.phone}, এলাকা: ${completedDraft.area}, ঠিকানা: ${completedDraft.address} — অর্ডার কনফার্ম করুন`
        : `Name: ${completedDraft.customerName}, Phone: ${completedDraft.phone}, Area: ${completedDraft.area}, Address: ${completedDraft.address} — confirm order`;

    sendPrompt(summaryText, completedDraft);
  }

  return (
    <div className="rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-5 cb-card-shadow">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2 sm:gap-3 border-b border-[#f1e4d8] pb-3.5 sm:pb-4">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-[#9f1239] text-white">
            <Bot className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-[#2d1810]">{t.agentTitle}</h3>
            <p className="text-xs text-[#6b5349]">{t.agentSubtitle}</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold text-amber-800 border border-amber-200">
          <Sparkles className="h-3.5 w-3.5" /> Multi-Agent AI
        </span>
      </div>

      {/* Quick Prompts */}
      <div className="mb-4 flex flex-wrap gap-1.5 sm:gap-2">
        {SAMPLE_PROMPTS[locale].map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendPrompt(prompt)}
            className="rounded-full border border-[#f1e4d8] bg-[#fffbf5] px-3 py-1.5 text-[11px] sm:text-xs font-medium text-[#2d1810] transition hover:border-[#9f1239] hover:text-[#9f1239]"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Conversation Feed */}
      <div className="mb-4 max-h-80 sm:max-h-[420px] space-y-3 overflow-y-auto pr-1">
        {turns.map((turn) => (
          <div
            key={turn.id}
            className={`flex min-w-0 flex-col ${
              turn.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm leading-relaxed [overflow-wrap:anywhere] ${
                turn.role === "user"
                  ? "bg-[#9f1239] text-white"
                  : "bg-[#fffbf5] border border-[#f1e4d8] text-[#2d1810]"
              }`}
            >
              {turn.text}
            </div>

            {/* Multi-Agent Handoff Pipeline Badges */}
            {turn.response?.agentsInvolved &&
              turn.response.agentsInvolved.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-[#6b5349]">
                    <Users className="h-3 w-3" />
                    {locale === "bn" ? "এজেন্ট টিম:" : "Agents:"}
                  </span>
                  {turn.response.agentsInvolved.map((step, idx) => (
                    <span
                      key={`${step.agent}-${idx}`}
                      title={step.summary}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        AGENT_BADGE_STYLE[step.agent]
                      }`}
                    >
                      {locale === "bn" ? step.roleBn : step.roleEn}
                    </span>
                  ))}
                </div>
              )}

            {/* Tool traces */}
            {turn.response?.toolsUsed && turn.response.toolsUsed.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {turn.response.toolsUsed.map((tr, idx) => (
                  <span
                    key={`${tr.tool}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-[10px] sm:text-[11px] font-medium text-stone-600 [overflow-wrap:anywhere]"
                  >
                    <Wrench className="h-3 w-3 shrink-0" /> {tr.tool}: {tr.summary}
                  </span>
                ))}
              </div>
            )}

            {/* Live Tracked Order Card */}
            {turn.response?.trackedOrder && (
              <div className="mt-2 w-full max-w-md rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#2d1810]">
                  <span className="inline-flex items-center gap-1.5">
                    <PackageSearch className="h-4 w-4 text-[#9f1239]" />
                    {turn.response.trackedOrder.orderCode}
                  </span>
                  <span className="rounded-full bg-[#9f1239] px-2.5 py-0.5 text-[10px] text-white">
                    {ORDER_STATUS_LABELS[turn.response.trackedOrder.status][locale]}
                  </span>
                </div>
                <div className="text-[#6b5349]">
                  {turn.response.trackedOrder.area} • ৳{turn.response.trackedOrder.totalBdt} (COD)
                </div>
              </div>
            )}

            {/* Confirmed COD Order Card */}
            {turn.response?.placedOrder && (
              <div className="mt-2 w-full max-w-md rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span className="inline-flex items-center gap-1.5 text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    {locale === "bn" ? "অর্ডার নিশ্চিত হয়েছে!" : "COD Order Confirmed!"}
                  </span>
                  <span className="rounded-lg bg-emerald-700 px-2 py-0.5 font-mono text-[11px] text-white">
                    {turn.response.placedOrder.orderCode}
                  </span>
                </div>
                <div>
                  {locale === "bn" ? "মোট:" : "Total:"} ৳
                  {turn.response.placedOrder.totalBdt} (COD) •{" "}
                  {turn.response.placedOrder.area}
                </div>
              </div>
            )}

            {/* Inline Conversational COD Checkout Card (only on latest turn while pendingDraft matches) */}
            {turn.response?.orderDraft &&
              pendingDraft &&
              turn.id === turns[turns.length - 1]?.id && (
                <form
                  onSubmit={handleInlineDraftSubmit}
                  className="mt-2 w-full max-w-lg rounded-2xl border border-[#9f1239]/30 bg-rose-50/50 p-3.5 text-xs space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#9f1239]">
                    <span>
                      {locale === "bn"
                        ? "🛍️ চ্যাট COD অর্ডার কনফার্মেশন"
                        : "🛍️ Quick Chat COD Checkout"}
                    </span>
                    <span>
                      {locale === "bn" ? "সাবটোটাল:" : "Subtotal:"} ৳
                      {pendingDraft.estimatedSubtotalBdt}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {pendingDraft.items.map((item) => (
                      <span
                        key={item.productId}
                        className="rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#2d1810]"
                      >
                        {item.quantity}× {locale === "bn" ? item.nameBn : item.nameEn} (৳
                        {item.unitPriceBdt * item.quantity})
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      required
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder={locale === "bn" ? "আপনার নাম *" : "Your Name *"}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                    />
                    <input
                      required
                      type="tel"
                      value={draftPhone}
                      onChange={(e) => setDraftPhone(e.target.value)}
                      placeholder={locale === "bn" ? "মোবাইল নম্বর (01...) *" : "Phone (01...) *"}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                    />
                    <input
                      required
                      type="text"
                      value={draftArea}
                      onChange={(e) => setDraftArea(e.target.value)}
                      placeholder={locale === "bn" ? "এলাকা (যেমন: ধানমন্ডি) *" : "Area (e.g. Dhanmondi) *"}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                    />
                    <input
                      required
                      type="text"
                      value={draftAddress}
                      onChange={(e) => setDraftAddress(e.target.value)}
                      placeholder={locale === "bn" ? "পূর্ণ ঠিকানা *" : "Full Address *"}
                      className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 rounded-xl bg-[#9f1239] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#be123c] disabled:opacity-60"
                    >
                      {locale === "bn"
                        ? "ক্যাশ অন ডেলিভারিতে অর্ডার কনফার্ম করুন"
                        : "Confirm COD Order Now"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDraft(null)}
                      className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs font-semibold text-[#6b5349]"
                    >
                      {locale === "bn" ? "বাতিল" : "Cancel"}
                    </button>
                  </div>
                </form>
              )}

            {/* Custom Cake Quote Card */}
            {turn.response?.customCakeQuote && (
              <div className="mt-2 w-full max-w-md rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-xs">
                <div className="font-bold text-rose-900">
                  🎂 {turn.response.customCakeQuote.flavor} (
                  {turn.response.customCakeQuote.weightPound} lb)
                </div>
                <div className="mt-1 text-rose-800">
                  Estimated: ৳{turn.response.customCakeQuote.estimatedPriceBdt} • Prep:{" "}
                  {turn.response.customCakeQuote.prepHours} hrs
                </div>
              </div>
            )}

            {/* Facebook Post Draft Card */}
            {turn.response?.fbPostDraft && (
              <div className="mt-2 w-full max-w-lg overflow-hidden rounded-2xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-950">
                <div className="font-bold mb-1">📘 Facebook Boost Caption Draft</div>
                <p className="whitespace-pre-line [overflow-wrap:anywhere]">
                  {locale === "bn"
                    ? turn.response.fbPostDraft.captionBn
                    : turn.response.fbPostDraft.captionEn}
                </p>
              </div>
            )}

            {/* Suggested Product Chips */}
            {turn.response?.suggestedProducts &&
              turn.response.suggestedProducts.length > 0 && (
                <div className="mt-2 grid w-full gap-2 sm:grid-cols-2">
                  {turn.response.suggestedProducts.slice(0, 4).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#f1e4d8] bg-white p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#2d1810]">
                          {locale === "bn" ? p.nameBn : p.nameEn}
                        </div>
                        <div className="text-[#9f1239] font-bold">৳{p.priceBdt}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAddProduct(p)}
                        className="shrink-0 rounded-lg bg-[#9f1239] px-2.5 py-1.5 font-semibold text-white hover:bg-[#be123c]"
                      >
                        + {locale === "bn" ? "কার্ট" : "Add"}
                      </button>
                    </div>
                  ))}
                </div>
              )}

            {/* One-click Combo Add */}
            {turn.response?.quickCartItems &&
              turn.response.quickCartItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => onAddQuickCombo(turn.response!.quickCartItems!)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {locale === "bn"
                    ? "সব সাজেশন একসাথে কার্টে নিন"
                    : "Add All Suggested Items to Cart"}
                </button>
              )}
          </div>
        ))}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.agentPlaceholder}
          className="min-w-0 flex-1 rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] px-3.5 sm:px-4 py-2.5 sm:py-3 text-sm outline-none focus:border-[#9f1239]"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#9f1239] px-4 sm:px-5 py-2.5 sm:py-3 text-sm font-semibold text-white transition hover:bg-[#be123c] disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{t.agentSend}</span>
        </button>
      </form>
    </div>
  );
}
