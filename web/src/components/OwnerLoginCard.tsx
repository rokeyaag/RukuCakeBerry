"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { BRAND_INFO } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

export function OwnerLoginCard({
  compact = false,
  onSuccess,
}: {
  compact?: boolean;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("bn");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error ??
            (locale === "bn"
              ? "লগইন ব্যর্থ হয়েছে।"
              : "Invalid credentials.")
        );
        return;
      }

      if (onSuccess) {
        onSuccess();
      } else {
        router.refresh();
      }
    } catch {
      setErrorMsg(
        locale === "bn"
          ? "সার্ভারে সংযোগ করা যায়নি।"
          : "Could not reach login server."
      );
    } finally {
      setLoading(false);
    }
  }

  const card = (
    <div className="w-full max-w-md rounded-3xl border border-[#f1e4d8] bg-white p-6 sm:p-7 cb-card-shadow">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/cakeberry-logo.jpg?v=3"
            alt="RukuCakeBerry Logo"
            className="h-12 w-12 rounded-full object-cover shadow-sm"
          />
          <div>
            <div className="cb-brand-animate text-lg font-extrabold">
              {BRAND_INFO.name}
            </div>
            <div className="text-[11px] text-[#6b5349]">
              {BRAND_INFO.websiteDomain}
            </div>
          </div>
        </div>

        <div className="flex items-center rounded-lg border border-[#f1e4d8] bg-[#fffbf5] p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setLocale("bn")}
            className={`rounded-md px-2 py-0.5 transition ${
              locale === "bn" ? "bg-[#9f1239] text-white" : "text-[#6b5349]"
            }`}
          >
            বাংলা
          </button>
          <button
            type="button"
            onClick={() => setLocale("en")}
            className={`rounded-md px-2 py-0.5 transition ${
              locale === "en" ? "bg-[#9f1239] text-white" : "text-[#6b5349]"
            }`}
          >
            EN
          </button>
        </div>
      </div>

      <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#9f1239]">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            {locale === "bn"
              ? "মালিক ও অটোমেশন প্যানেল লগইন"
              : "Owner & Automation Hub Login"}
          </span>
        </div>
        <p className="mt-1 text-xs text-[#6b5349] leading-relaxed">
          {locale === "bn"
            ? "অর্ডার, প্রোডাক্ট আপলোড, ফেসবুক অটো-পোস্ট এবং সার্টিফিকেট ব্যবস্থাপনার জন্য অনুগ্রহ করে মালিক হিসেবে লগইন করুন।"
            : "Sign in as the store owner to manage orders, product uploads, Facebook automation, and certificates."}
        </p>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-bold text-[#2d1810]">
            {locale === "bn" ? "মালিক ইউজারনেম" : "Owner Username"}
          </label>
          <div className="relative">
            <UserCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b5349]" />
            <input
              required
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="rokeya"
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#9f1239]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#2d1810]">
            {locale === "bn" ? "পাসওয়ার্ড" : "Password"}
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b5349]" />
            <input
              required
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2.5 pl-9 pr-10 text-sm outline-none focus:border-[#9f1239]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#6b5349] hover:bg-stone-100"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#9f1239] py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#be123c] disabled:opacity-60"
        >
          <Lock className="h-4 w-4" />
          {loading
            ? locale === "bn"
              ? "যাচাই হচ্ছে..."
              : "Verifying..."
            : locale === "bn"
            ? "নিরাপদ লগইন করুন"
            : "Sign In Securely"}
        </button>
      </form>

      {!compact && (
        <div className="mt-5 flex items-center justify-between border-t border-[#f1e4d8] pt-4 text-xs">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-semibold text-[#6b5349] hover:text-[#9f1239]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {locale === "bn" ? "স্টোরফ্রন্টে ফিরুন" : "Back to Store"}
          </Link>
          <span className="text-[11px] text-[#6b5349]">
            HttpOnly Session Protected
          </span>
        </div>
      )}
    </div>
  );

  if (compact) {
    return card;
  }

  return (
    <div className="flex min-h-screen items-center justify-center cb-pattern-bg px-4 py-10">
      {card}
    </div>
  );
}
