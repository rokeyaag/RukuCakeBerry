"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { BRAND_INFO } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

type AuthTab = "login" | "register" | "reset";

export function OwnerLoginCard({
  compact = false,
  onSuccess,
}: {
  compact?: boolean;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("bn");
  const [tab, setTab] = useState<AuthTab>("login");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Login states
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Register states
  const [regFullName, setRegFullName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regContact, setRegContact] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regInviteCode, setRegInviteCode] = useState("");
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState<string | null>(
    null
  );
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Reset states
  const [resetUsername, setResetUsername] = useState("");
  const [resetRecoveryCode, setResetRecoveryCode] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");

  function switchTab(next: AuthTab) {
    setTab(next);
    setErrorMsg(null);
    setInfoMsg(null);
  }

  function finishAuth() {
    if (onSuccess) {
      onSuccess();
    } else {
      router.refresh();
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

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
            (locale === "bn" ? "লগইন ব্যর্থ হয়েছে।" : "Invalid credentials.")
        );
        return;
      }

      finishAuth();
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

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (regPassword !== regConfirmPassword) {
      setErrorMsg(
        locale === "bn"
          ? "দুটি পাসওয়ার্ড মেলেনি — অনুগ্রহ করে একই পাসওয়ার্ড দিন।"
          : "Passwords do not match."
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: regFullName.trim(),
          username: regUsername.trim(),
          contact: regContact.trim(),
          password: regPassword,
          inviteCode: regInviteCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Registration failed.");
        return;
      }

      setIssuedRecoveryCode(data.recoveryCode ?? null);
      setInfoMsg(
        locale === "bn"
          ? `অ্যাকাউন্ট (@${data.user?.username}) তৈরি হয়েছে! নিচের রিকভারি কোডটি নিরাপদে সেভ করে রাখুন।`
          : `Account (@${data.user?.username}) created! Please save your one-time recovery code below.`
      );
    } catch {
      setErrorMsg(
        locale === "bn"
          ? "রেজিস্ট্রেশনের সময় নেটওয়ার্ক সমস্যা হয়েছে।"
          : "Network error during registration."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (resetNewPassword !== resetConfirmPassword) {
      setErrorMsg(
        locale === "bn"
          ? "নতুন পাসওয়ার্ড দুটি মেলেনি।"
          : "New passwords do not match."
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: resetUsername.trim(),
          recoveryCode: resetRecoveryCode.trim(),
          newPassword: resetNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Password reset failed.");
        return;
      }

      setIssuedRecoveryCode(data.nextRecoveryCode ?? null);
      setUsername(data.username ?? resetUsername.trim());
      setPassword("");
      setResetRecoveryCode("");
      setResetNewPassword("");
      setResetConfirmPassword("");
      setInfoMsg(
        locale === "bn"
          ? "পাসওয়ার্ড সফলভাবে রিসেট হয়েছে! আপনার নতুন রিকভারি কোড সেভ করে লগইন করুন।"
          : "Password reset successful! Save your new recovery code below and sign in."
      );
      setTab("login");
    } catch {
      setErrorMsg(
        locale === "bn"
          ? "পাসওয়ার্ড রিসেটে সমস্যা হয়েছে।"
          : "Network error during password reset."
      );
    } finally {
      setLoading(false);
    }
  }

  function copyCode(code: string) {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopiedRecovery(true);
    setTimeout(() => setCopiedRecovery(false), 1800);
  }

  const card = (
    <div className="w-full max-w-md rounded-3xl border border-[#f1e4d8] bg-white p-6 sm:p-7 cb-card-shadow">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between">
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

      {/* Auth Mode Tabs */}
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] p-1 text-[11px] font-bold">
        <button
          type="button"
          onClick={() => switchTab("login")}
          className={`rounded-xl py-2 transition ${
            tab === "login"
              ? "bg-[#9f1239] text-white shadow-xs"
              : "text-[#6b5349] hover:text-[#2d1810]"
          }`}
        >
          {locale === "bn" ? "লগইন" : "Sign In"}
        </button>
        <button
          type="button"
          onClick={() => switchTab("register")}
          className={`rounded-xl py-2 transition ${
            tab === "register"
              ? "bg-[#9f1239] text-white shadow-xs"
              : "text-[#6b5349] hover:text-[#2d1810]"
          }`}
        >
          {locale === "bn" ? "রেজিস্ট্রেশন" : "Register"}
        </button>
        <button
          type="button"
          onClick={() => switchTab("reset")}
          className={`rounded-xl py-2 transition ${
            tab === "reset"
              ? "bg-[#9f1239] text-white shadow-xs"
              : "text-[#6b5349] hover:text-[#2d1810]"
          }`}
        >
          {locale === "bn" ? "পাসওয়ার্ড রিসেট" : "Reset"}
        </button>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900">
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-950 space-y-2">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
          {issuedRecoveryCode && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2">
              <span className="font-mono text-xs font-bold text-[#2d1810]">
                {issuedRecoveryCode}
              </span>
              <button
                type="button"
                onClick={() => copyCode(issuedRecoveryCode)}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-1 text-[10px] font-bold text-white"
              >
                {copiedRecovery ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedRecovery
                  ? locale === "bn"
                    ? "কপি হয়েছে"
                    : "Copied"
                  : locale === "bn"
                  ? "কপি"
                  : "Copy"}
              </button>
            </div>
          )}
          {tab === "register" && (
            <button
              type="button"
              onClick={finishAuth}
              className="w-full rounded-lg bg-emerald-700 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              {locale === "bn"
                ? "মালিক প্যানেলে প্রবেশ করুন →"
                : "Enter Owner Hub →"}
            </button>
          )}
        </div>
      )}

      {/* TAB 1: LOGIN */}
      {tab === "login" && (
        <form onSubmit={handleLogin} className="space-y-3.5">
          <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3 text-xs text-[#6b5349]">
            <div className="flex items-center gap-1.5 font-bold text-[#9f1239]">
              <ShieldCheck className="h-4 w-4" />
              <span>
                {locale === "bn"
                  ? "মালিক ও অটোমেশন প্যানেল লগইন"
                  : "Owner & Automation Hub Login"}
              </span>
            </div>
            <p className="mt-1 leading-relaxed">
              {locale === "bn"
                ? "অর্ডার, প্রোডাক্ট আপলোড, ফেসবুক অটো-পোস্ট ও সার্টিফিকেট পরিচালনা করতে সাইন ইন করুন।"
                : "Sign in to manage orders, product uploads, Facebook automation, and certificates."}
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#2d1810]">
              {locale === "bn" ? "ইউজারনেম" : "Username"}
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
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-bold text-[#2d1810]">
                {locale === "bn" ? "পাসওয়ার্ড" : "Password"}
              </label>
              <button
                type="button"
                onClick={() => switchTab("reset")}
                className="text-[11px] font-semibold text-[#9f1239] hover:underline"
              >
                {locale === "bn" ? "পাসওয়ার্ড ভুলে গেছেন?" : "Forgot password?"}
              </button>
            </div>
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

          <div className="text-center text-[11px] text-[#6b5349]">
            {locale === "bn" ? "নতুন অ্যাডমিন অ্যাকাউন্ট দরকার? " : "Need a manager account? "}
            <button
              type="button"
              onClick={() => switchTab("register")}
              className="font-bold text-[#9f1239] hover:underline"
            >
              {locale === "bn" ? "রেজিস্ট্রেশন করুন" : "Register here"}
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: REGISTER */}
      {tab === "register" && !issuedRecoveryCode && (
        <form onSubmit={handleRegister} className="space-y-3">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-[11px] text-amber-950 leading-relaxed">
            <strong>
              {locale === "bn"
                ? "সুরক্ষিত রেজিস্ট্রেশন:"
                : "Protected Registration:"}
            </strong>{" "}
            {locale === "bn"
              ? "বাইরের কেউ যেন ফেক অ্যাডমিন না বানাতে পারে, সেজন্য মালিক প্যানেল থেকে প্রাপ্ত ইনভাইট কোড দিতে হবে।"
              : "To prevent unauthorized admin signups, an Owner Invite Code from the Owner Hub is required."}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "পুরো নাম *" : "Full Name *"}
              </label>
              <input
                required
                minLength={2}
                type="text"
                value={regFullName}
                onChange={(e) => setRegFullName(e.target.value)}
                placeholder="Rokeya Begum"
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "ইউজারনেম *" : "Username *"}
              </label>
              <input
                required
                minLength={3}
                type="text"
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                placeholder="ruku-manager"
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
              {locale === "bn" ? "মোবাইল বা ইমেইল" : "Phone or Email"}
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b5349]" />
              <input
                type="text"
                value={regContact}
                onChange={(e) => setRegContact(e.target.value)}
                placeholder="017xxxxxxxx / owner@rukucakeberry.com"
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-8 pr-3 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "পাসওয়ার্ড (৬+) *" : "Password (6+) *"}
              </label>
              <input
                required
                minLength={6}
                type="password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "কনফার্ম পাসওয়ার্ড *" : "Confirm *"}
              </label>
              <input
                required
                minLength={6}
                type="password"
                value={regConfirmPassword}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
              {locale === "bn" ? "মালিক ইনভাইট কোড *" : "Owner Invite Code *"}
            </label>
            <input
              required
              type="text"
              value={regInviteCode}
              onChange={(e) => setRegInviteCode(e.target.value)}
              placeholder="RUKU-INV-XXXX-XXXX"
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 font-mono text-xs outline-none focus:border-[#9f1239]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#9f1239] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#be123c] disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {loading
              ? locale === "bn"
                ? "অ্যাকাউন্ট তৈরি হচ্ছে..."
                : "Registering..."
              : locale === "bn"
              ? "নতুন অ্যাকাউন্ট রেজিস্টার করুন"
              : "Create Admin Account"}
          </button>
        </form>
      )}

      {/* TAB 3: RESET PASSWORD */}
      {tab === "reset" && (
        <form onSubmit={handleResetPassword} className="space-y-3">
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3 text-[11px] text-blue-950 leading-relaxed">
            {locale === "bn"
              ? "পাসওয়ার্ড ভুলে গেলে আপনার ইউজারনেম এবং সংরক্ষিত রিকভারি কোড (অথবা সার্ভার OWNER_RECOVERY_CODE) দিয়ে নতুন পাসওয়ার্ড সেট করুন।"
              : "Forgot your password? Enter your username and saved Recovery Code (or server OWNER_RECOVERY_CODE) to set a new password."}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
              {locale === "bn" ? "ইউজারনেম *" : "Username *"}
            </label>
            <input
              required
              type="text"
              value={resetUsername}
              onChange={(e) => setResetUsername(e.target.value)}
              placeholder="rokeya"
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
              {locale === "bn" ? "রিকভারি কোড *" : "Recovery Code *"}
            </label>
            <input
              required
              type="text"
              value={resetRecoveryCode}
              onChange={(e) => setResetRecoveryCode(e.target.value)}
              placeholder="RUKU-REC-XXXX-XXXX"
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 font-mono text-xs outline-none focus:border-[#9f1239]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "নতুন পাসওয়ার্ড *" : "New Password *"}
              </label>
              <input
                required
                minLength={6}
                type="password"
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "কনফার্ম করুন *" : "Confirm *"}
              </label>
              <input
                required
                minLength={6}
                type="password"
                value={resetConfirmPassword}
                onChange={(e) => setResetConfirmPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2d1810] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#4a291b] disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {loading
              ? locale === "bn"
                ? "রিসেট হচ্ছে..."
                : "Resetting..."
              : locale === "bn"
              ? "নতুন পাসওয়ার্ড সেট করুন"
              : "Reset Password"}
          </button>
        </form>
      )}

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
