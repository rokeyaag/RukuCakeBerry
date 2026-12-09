"use client";

import { useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Send,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import type {
  AgentChatResponse,
  AgentRoleId,
  Locale,
} from "@/lib/types";

interface OwnerTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: AgentChatResponse;
}

const OWNER_PROMPTS: Record<Locale, string[]> = {
  bn: [
    "আজকের বিক্রি ও পেন্ডিং অর্ডার দেখাও",
    "কোন আইটেমের স্টক কম?",
    "কোন প্রোডাক্ট ফেসবুকে বুস্ট করব?",
    "ফেসবুক বুস্ট ক্যাম্পেইন তৈরি করো",
    "ডেইলি কিচেন ডাইজেস্ট তৈরি করো",
  ],
  en: [
    "Show sales & pending orders",
    "Which items are low on stock?",
    "Which product should I boost on FB?",
    "Create a Facebook boost campaign",
    "Log daily kitchen digest",
  ],
};

const ROLE_BADGE: Record<AgentRoleId, string> = {
  supervisor: "border-purple-200 bg-purple-50 text-purple-900",
  menu_cake: "border-rose-200 bg-rose-50 text-[#9f1239]",
  order_checkout: "border-emerald-200 bg-emerald-50 text-emerald-900",
  facebook_growth: "border-blue-200 bg-blue-50 text-blue-900",
  owner_ops: "border-amber-200 bg-amber-50 text-amber-900",
};

export function OwnerCopilotPanel({
  locale,
  onActionExecuted,
}: {
  locale: Locale;
  onActionExecuted?: () => Promise<void> | void;
}) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [turns, setTurns] = useState<OwnerTurn[]>([
    {
      id: "welcome",
      role: "assistant",
      text:
        locale === "bn"
          ? "স্বাগতম রোকেয়া বেগম! আমি আপনার Owner Multi-Agent Copilot (Supervisor + Owner Ops + Facebook Growth)। আজকের বিক্রি, লো-স্টক, কিচেন ডাইজেস্ট অথবা ফেসবুক বুস্ট সাজেশন জানতে নিচে ক্লিক বা টাইপ করুন।"
          : "Welcome, Rokeya Begum! Ask your Owner Multi-Agent Copilot (Supervisor + Owner Ops + Facebook Growth) about live sales, low-stock alerts, kitchen digests, or Facebook boost picks.",
    },
  ]);

  async function askCopilot(promptText?: string) {
    const query = (promptText ?? input).trim();
    if (!query || loading) return;

    const history = turns
      .filter((t) => t.id !== "welcome")
      .slice(-8)
      .map((t) => ({ role: t.role, text: t.text }));

    setTurns((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: "user", text: query },
    ]);
    if (!promptText) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/agent/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: query, history }),
      });
      const data = (await res.json()) as AgentChatResponse & { error?: string };
      if (!res.ok) {
        setTurns((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: "assistant",
            text: data.error ?? "Owner Copilot request failed.",
          },
        ]);
        return;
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

      if (
        data.toolsUsed.some(
          (t) =>
            t.tool === "recordOwnerDigest" ||
            t.tool === "createOwnerBoostCampaign"
        )
      ) {
        await onActionExecuted?.();
      }
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          text:
            locale === "bn"
              ? "নেটওয়ার্ক সমস্যার কারণে Owner Copilot-এ সংযোগ হয়নি।"
              : "Network error reaching Owner Copilot.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  return (
    <section className="rounded-3xl border border-amber-200 bg-white p-4 sm:p-6 cb-card-shadow space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f1e4d8] pb-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2d1810] text-amber-300">
            <Bot className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#2d1810]">
              {locale === "bn"
                ? "রোকেয়া বেগমের Owner Operations Multi-Agent Copilot"
                : "Owner Operations Multi-Agent Copilot"}
            </h2>
            <p className="text-xs text-[#6b5349]">
              {locale === "bn"
                ? "লাইভ সেলস রিপোর্ট • লো-স্টক অ্যালার্ট • কিচেন ডাইজেস্ট • AI ফেসবুক বুস্ট সাজেশন"
                : "Live sales analytics • Low-stock alerts • Kitchen digests • AI Facebook boost picks"}
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900">
          <Sparkles className="h-3.5 w-3.5" /> Phase 3 Owner AI
        </span>
      </div>

      {/* Quick Owner Prompts */}
      <div className="flex flex-wrap gap-1.5 sm:gap-2">
        {OWNER_PROMPTS[locale].map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => askCopilot(prompt)}
            className="rounded-full border border-[#f1e4d8] bg-[#fffbf5] px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#2d1810] transition hover:border-[#9f1239] hover:text-[#9f1239]"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="max-h-80 sm:max-h-96 space-y-3 overflow-y-auto pr-1">
        {turns.map((turn) => (
          <div
            key={turn.id}
            className={`flex min-w-0 flex-col ${
              turn.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm leading-relaxed [overflow-wrap:anywhere] ${
                turn.role === "user"
                  ? "bg-[#2d1810] text-white"
                  : "border border-[#f1e4d8] bg-[#fffbf5] text-[#2d1810]"
              }`}
            >
              {turn.text}
            </div>

            {turn.response?.agentsInvolved && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#6b5349]">
                  <Users className="h-3 w-3" />
                  {locale === "bn" ? "টিম:" : "Team:"}
                </span>
                {turn.response.agentsInvolved.map((step, idx) => (
                  <span
                    key={`${step.agent}-${idx}`}
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      ROLE_BADGE[step.agent]
                    }`}
                  >
                    {locale === "bn" ? step.roleBn : step.roleEn}
                  </span>
                ))}
              </div>
            )}

            {turn.response?.ownerInsights && (
              <div className="mt-2 grid w-full max-w-xl grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="rounded-xl border border-[#f1e4d8] bg-white p-2.5">
                  <div className="text-[#6b5349]">
                    {locale === "bn" ? "মোট বিক্রি" : "Revenue"}
                  </div>
                  <div className="font-bold text-[#9f1239]">
                    ৳{turn.response.ownerInsights.totalRevenueBdt}
                  </div>
                </div>
                <div className="rounded-xl border border-[#f1e4d8] bg-white p-2.5">
                  <div className="text-[#6b5349]">
                    {locale === "bn" ? "চলমান অর্ডার" : "Pending"}
                  </div>
                  <div className="font-bold text-[#2d1810]">
                    {turn.response.ownerInsights.pendingOrders} /{" "}
                    {turn.response.ownerInsights.totalOrders}
                  </div>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-2.5">
                  <div className="text-blue-900">
                    {locale === "bn" ? "FB অর্ডার" : "FB Orders"}
                  </div>
                  <div className="font-bold text-blue-700">
                    {turn.response.ownerInsights.facebookOrders}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5">
                  <div className="text-amber-900">
                    {locale === "bn" ? "লো স্টক" : "Low Stock"}
                  </div>
                  <div className="font-bold text-amber-800">
                    {turn.response.ownerInsights.lowStockProducts.length}
                  </div>
                </div>
              </div>
            )}

            {turn.response?.fbPostDraft && (
              <div className="mt-2 w-full max-w-xl rounded-2xl border border-blue-200 bg-blue-50/70 p-3 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-blue-950">
                  <span className="inline-flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5 text-blue-700" />
                    {locale === "bn"
                      ? "রেডি FB বুস্ট ক্যাপশন"
                      : "Ready FB Boost Caption"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        turn.id,
                        locale === "bn"
                          ? turn.response!.fbPostDraft!.captionBn
                          : turn.response!.fbPostDraft!.captionEn
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-blue-900 border border-blue-200"
                  >
                    {copiedKey === turn.id ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedKey === turn.id ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="whitespace-pre-line rounded-xl bg-white p-2.5 text-[11px] text-[#2d1810] border border-blue-200 [overflow-wrap:anywhere]">
                  {locale === "bn"
                    ? turn.response.fbPostDraft.captionBn
                    : turn.response.fbPostDraft.captionEn}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askCopilot();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            locale === "bn"
              ? "বিক্রি, লো-স্টক বা ফেসবুক বুস্ট নিয়ে জিজ্ঞেস করুন..."
              : "Ask about revenue, low stock, kitchen digest, or FB boost..."
          }
          className="min-w-0 flex-1 rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm outline-none focus:border-[#9f1239]"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-[#2d1810] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#4a291b] disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">
            {locale === "bn" ? "জিজ্ঞেস করুন" : "Ask AI"}
          </span>
        </button>
      </form>
    </section>
  );
}
