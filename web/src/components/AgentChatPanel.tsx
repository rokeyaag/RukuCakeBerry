"use client";

import { useState } from "react";
import { Bot, Send, ShoppingBag, Sparkles, Wrench } from "lucide-react";
import { UI_TEXT } from "@/lib/i18n";
import type { AgentChatResponse, Locale, Product } from "@/lib/types";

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
    "ফেসবুক বুস্ট পোস্ট লিখে দাও",
  ],
  en: [
    "Show me winter cakes",
    "2 pound chocolate birthday cake quote",
    "Suggest a snack & cake combo",
    "Draft a Facebook boost post",
  ],
};

export function AgentChatPanel({
  locale,
  onAddProduct,
  onAddQuickCombo,
}: {
  locale: Locale;
  onAddProduct: (product: Product) => void;
  onAddQuickCombo: (items: Array<{ productId: string; quantity: number }>) => void;
}) {
  const t = UI_TEXT[locale];
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: "welcome",
      role: "assistant",
      text:
        locale === "bn"
          ? "আসসালামু আলাইকুম! আমি RukuCakeBerry-এর AI অ্যাসিস্ট্যান্ট। শীতের কেক, পেস্ট্রি, সিঙ্গারা-সমুচা, কাস্টম কেকের দাম অথবা ফেসবুক পোস্ট — যেকোনো বিষয়ে জিজ্ঞেস করুন!"
          : "Welcome to RukuCakeBerry! Ask me about our 31 homemade items, winter cakes, custom cake pricing, snack combos, or order tracking.",
    },
  ]);

  async function sendPrompt(textToSend?: string) {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;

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
        body: JSON.stringify({ message: query }),
      });
      const data = (await res.json()) as AgentChatResponse;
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
          <Sparkles className="h-3.5 w-3.5" /> Agentic AI
        </span>
      </div>

      {/* Quick Prompts */}
      <div className="mb-4 flex flex-wrap gap-2">
        {SAMPLE_PROMPTS[locale].map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendPrompt(prompt)}
            className="rounded-full border border-[#f1e4d8] bg-[#fffbf5] px-3 py-1.5 text-xs font-medium text-[#2d1810] transition hover:border-[#9f1239] hover:text-[#9f1239]"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Conversation Feed */}
      <div className="mb-4 max-h-80 sm:max-h-96 space-y-3 overflow-y-auto pr-1">
        {turns.map((turn) => (
          <div
            key={turn.id}
            className={`flex min-w-0 flex-col ${
              turn.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[88%] rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm leading-relaxed [overflow-wrap:anywhere] ${
                turn.role === "user"
                  ? "bg-[#9f1239] text-white"
                  : "bg-[#fffbf5] border border-[#f1e4d8] text-[#2d1810]"
              }`}
            >
              {turn.text}
            </div>

            {/* Tool traces */}
            {turn.response?.toolsUsed && turn.response.toolsUsed.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {turn.response.toolsUsed.map((tr, idx) => (
                  <span
                    key={`${tr.tool}-${idx}`}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600"
                  >
                    <Wrench className="h-3 w-3" /> {tr.tool}: {tr.summary}
                  </span>
                ))}
              </div>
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
