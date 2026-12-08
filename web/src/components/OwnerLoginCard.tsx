"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { BRAND_INFO } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { PasswordInput } from "./PasswordInput";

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

  // Login Step 1 states
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  // Login Step 2 (8-digit 2FA PIN) states
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [challengeUser, setChallengeUser] = useState<string>("");
  const [twoStepPin, setTwoStepPin] = useState("");

  // Register states
  const [regFullName, setRegFullName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regContact, setRegContact] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regPin, setRegPin] = useState("");
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState<string | null>(
    null
  );
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Reset states
  const [resetUsername, setResetUsername] = useState("");
  const [resetRecoveryCode, setResetRecoveryCode] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [resetNewPin, setResetNewPin] = useState("");

  function switchTab(next: AuthTab) {
    setTab(next);
    setChallengeToken(null);
    setTwoStepPin("");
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

      if (data.requiresTwoStep && data.challengeToken) {
        setChallengeToken(String(data.challengeToken));
        setChallengeUser(String(data.username ?? username.trim()));
        setTwoStepPin("");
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

  async function handleVerifyTwoStep(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeToken || twoStepPin.length !== 8) {
      setErrorMsg(
        locale === "bn"
          ? "দয়া করে ঠিক ৮ সংখ্যার (0-9) পিন দিন।"
          : "Please enter the exact 8-digit security PIN."
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken,
          pin: twoStepPin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error ??
            (locale === "bn"
              ? "৮-সংখ্যার ২য়-ধাপ পিন সঠিক নয়।"
              : "Invalid 8-digit security PIN.")
        );
        return;
      }

      finishAuth();
    } catch {
      setErrorMsg(
        locale === "bn"
          ? "২-ধাপ যাচাইয়ের সময় নেটওয়ার্ক সমস্যা হয়েছে।"
          : "Network error during 2-step verification."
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

    if (!/^\d{8}$/.test(regPin)) {
      setErrorMsg(
        locale === "bn"
          ? "২য়-ধাপের পিন অবশ্যই ঠিক ৮ সংখ্যার (0-9) হতে হবে।"
          : "2-Step PIN must be exactly 8 digits (0-9)."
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
          pin: regPin,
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
          ? `অ্যাকাউন্ট (@${data.user?.username}) ও ৮-সংখ্যার ২-ধাপ নিরাপত্তা চালু হয়েছে! নিচের রিকভারি কোডটি নিরাপদে সেভ করে রাখুন।`
          : `Account (@${data.user?.username}) & 8-digit 2-step security enabled! Save your recovery code below.`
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

    if (resetNewPin && !/^\d{8}$/.test(resetNewPin)) {
      setErrorMsg(
        locale === "bn"
          ? "নতুন ২য়-ধাপ পিন দিলে তা ঠিক ৮ সংখ্যার (0-9) হতে হবে।"
          : "New 2-Step PIN must be exactly 8 digits if provided."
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
          newPin: resetNewPin || undefined,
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
      setResetNewPin("");
      setInfoMsg(
        locale === "bn"
          ? "পাসওয়ার্ড সফলভাবে রিসেট হয়েছে! আপনার নতুন রিকভারি কোড সেভ করে লগইন করুন।"
          : "Password reset successful! Save your new recovery code below and sign in."
      );
      setTab("login");
      setChallengeToken(null);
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
    <div className="w-full max-w-md rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-7 cb-card-shadow">
      {/* Header */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <img
            src="/cakeberry-logo.jpg?v=3"
            alt="RukuCakeBerry Logo"
            className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 rounded-full object-cover shadow-sm"
          />
          <div className="min-w-0">
            <div className="cb-brand-animate truncate text-base sm:text-lg font-extrabold">
              {BRAND_INFO.name}
            </div>
            <div className="truncate text-[11px] text-[#6b5349]">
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
      {!challengeToken && (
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
      )}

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

      {/* TAB 1 - STEP 2: 8-DIGIT 2-STEP VERIFICATION */}
      {tab === "login" && challengeToken && (
        <form onSubmit={handleVerifyTwoStep} className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-950">
            <div className="flex items-center gap-2 font-bold text-emerald-900">
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>
                {locale === "bn"
                  ? "ধাপ ২/২: ৮-সংখ্যার নিরাপত্তা পিন যাচাই"
                  : "Step 2/2: 8-Digit 2-Step Verification"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-emerald-900/90 leading-relaxed">
              {locale === "bn"
                ? `@${challengeUser}-এর ১ম ধাপ পাসওয়ার্ড সঠিক হয়েছে। এখন আপনার ৮ সংখ্যার গোপন ২য়-ধাপ পিন দিন।`
                : `Step 1 password verified for @${challengeUser}. Enter your 8-digit 2nd-step security PIN to unlock.`}
            </p>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs font-bold text-[#2d1810]">
              <label>
                {locale === "bn"
                  ? "৮-সংখ্যার ২য়-ধাপ পিন (0-9)"
                  : "8-Digit Security PIN (0-9)"}
              </label>
              <span className="font-mono text-[11px] text-[#9f1239]">
                {twoStepPin.length}/8
              </span>
            </div>
            <PasswordInput
              required
              autoFocus
              inputMode="numeric"
              pattern="\d{8}"
              maxLength={8}
              value={twoStepPin}
              onChange={(e) =>
                setTwoStepPin(e.target.value.replace(/\D/g, "").slice(0, 8))
              }
              placeholder="••••••••"
              leftIcon={<KeyRound className="h-4 w-4" />}
              showLabel={locale === "bn" ? "পিন দেখুন" : "Show PIN"}
              hideLabel={locale === "bn" ? "পিন লুকান" : "Hide PIN"}
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2.5 pl-9 pr-10 text-center font-mono text-base tracking-[0.3em] outline-none focus:border-[#9f1239]"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setChallengeToken(null);
                setTwoStepPin("");
                setErrorMsg(null);
              }}
              className="rounded-xl border border-[#f1e4d8] bg-white px-4 py-2.5 text-xs font-bold text-[#6b5349] hover:text-[#2d1810]"
            >
              {locale === "bn" ? "← পেছনে" : "← Back"}
            </button>
            <button
              type="submit"
              disabled={loading || twoStepPin.length !== 8}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#9f1239] py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#be123c] disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {loading
                ? locale === "bn"
                  ? "যাচাই হচ্ছে..."
                  : "Verifying..."
                : locale === "bn"
                ? "৮-সংখ্যা যাচাই করে প্রবেশ করুন"
                : "Verify 8-Digit PIN & Enter"}
            </button>
          </div>
        </form>
      )}

      {/* TAB 1 - STEP 1: LOGIN */}
      {tab === "login" && !challengeToken && (
        <form onSubmit={handleLogin} className="space-y-3.5">
          <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-3 text-xs text-[#6b5349]">
            <div className="flex items-center gap-1.5 font-bold text-[#9f1239]">
              <ShieldCheck className="h-4 w-4" />
              <span>
                {locale === "bn"
                  ? "২-ধাপের সুরক্ষিত মালিক লগইন (ধাপ ১/২)"
                  : "2-Step Protected Owner Login (Step 1/2)"}
              </span>
            </div>
            <p className="mt-1 leading-relaxed">
              {locale === "bn"
                ? "প্রথমে ইউজারনেম ও পাসওয়ার্ড দিন — এরপর ২য় ধাপে ৮-সংখ্যার সিকিউরিটি পিন চাইবে।"
                : "Enter username & password first — then verify your 8-digit 2nd-step PIN."}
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
            <PasswordInput
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              leftIcon={<KeyRound className="h-4 w-4" />}
              showLabel={locale === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password"}
              hideLabel={locale === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password"}
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2.5 pl-9 pr-10 text-sm outline-none focus:border-[#9f1239]"
            />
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
                : "Checking..."
              : locale === "bn"
              ? "পরবর্তী ধাপে যান →"
              : "Continue to 2nd Step →"}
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
              ? "নাম, ইউজারনেম, পাসওয়ার্ড ও ৮-সংখ্যার ২য়-ধাপ পিন দিয়ে নতুন অ্যাকাউন্ট তৈরি করুন।"
              : "Create a new account with your password and an 8-digit 2nd-step PIN."}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "পাসওয়ার্ড (৬+) *" : "Password (6+) *"}
              </label>
              <PasswordInput
                required
                minLength={6}
                autoComplete="new-password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="••••••"
                showLabel={locale === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password"}
                hideLabel={locale === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password"}
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "কনফার্ম পাসওয়ার্ড *" : "Confirm *"}
              </label>
              <PasswordInput
                required
                minLength={6}
                autoComplete="new-password"
                value={regConfirmPassword}
                onChange={(e) => setRegConfirmPassword(e.target.value)}
                placeholder="••••••"
                showLabel={locale === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password"}
                hideLabel={locale === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password"}
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#2d1810]">
              <label>
                {locale === "bn"
                  ? "৮-সংখ্যার ২য়-ধাপ পিন (0-9) *"
                  : "8-Digit 2nd-Step PIN (0-9) *"}
              </label>
              <span className="font-mono text-[#9f1239]">{regPin.length}/8</span>
            </div>
            <PasswordInput
              required
              inputMode="numeric"
              pattern="\d{8}"
              maxLength={8}
              value={regPin}
              onChange={(e) =>
                setRegPin(e.target.value.replace(/\D/g, "").slice(0, 8))
              }
              placeholder="12345678"
              showLabel={locale === "bn" ? "পিন দেখুন" : "Show PIN"}
              hideLabel={locale === "bn" ? "পিন লুকান" : "Hide PIN"}
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 font-mono text-xs tracking-widest outline-none focus:border-[#9f1239]"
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

      {/* TAB 3: RESET PASSWORD & 8-DIGIT PIN */}
      {tab === "reset" && (
        <form onSubmit={handleResetPassword} className="space-y-3">
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3 text-[11px] text-blue-950 leading-relaxed">
            {locale === "bn"
              ? "পাসওয়ার্ড বা ৮-সংখ্যার পিন ভুলে গেলে আপনার ইউজারনেম এবং রিকভারি কোড দিয়ে নতুন পাসওয়ার্ড ও পিন সেট করুন।"
              : "Use your username and saved Recovery Code to reset your password and optionally set a new 8-digit PIN."}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "নতুন পাসওয়ার্ড *" : "New Password *"}
              </label>
              <PasswordInput
                required
                minLength={6}
                autoComplete="new-password"
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                placeholder="••••••"
                showLabel={locale === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password"}
                hideLabel={locale === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password"}
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#2d1810]">
                {locale === "bn" ? "কনফার্ম করুন *" : "Confirm *"}
              </label>
              <PasswordInput
                required
                minLength={6}
                autoComplete="new-password"
                value={resetConfirmPassword}
                onChange={(e) => setResetConfirmPassword(e.target.value)}
                placeholder="••••••"
                showLabel={locale === "bn" ? "পাসওয়ার্ড দেখুন" : "Show password"}
                hideLabel={locale === "bn" ? "পাসওয়ার্ড লুকান" : "Hide password"}
                className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#2d1810]">
              <label>
                {locale === "bn"
                  ? "নতুন ৮-সংখ্যার ২য়-ধাপ পিন (ঐচ্ছিক)"
                  : "New 8-Digit 2nd-Step PIN (Optional)"}
              </label>
              {resetNewPin && (
                <span className="font-mono text-[#9f1239]">
                  {resetNewPin.length}/8
                </span>
              )}
            </div>
            <PasswordInput
              inputMode="numeric"
              maxLength={8}
              value={resetNewPin}
              onChange={(e) =>
                setResetNewPin(e.target.value.replace(/\D/g, "").slice(0, 8))
              }
              placeholder="8 digits (optional)"
              showLabel={locale === "bn" ? "পিন দেখুন" : "Show PIN"}
              hideLabel={locale === "bn" ? "পিন লুকান" : "Hide PIN"}
              className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] py-2 pl-3 pr-9 font-mono text-xs tracking-widest outline-none focus:border-[#9f1239]"
            />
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
              ? "পাসওয়ার্ড ও পিন রিসেট করুন"
              : "Reset Password & PIN"}
          </button>
        </form>
      )}

      {!compact && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1e4d8] pt-4 text-xs">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-semibold text-[#6b5349] hover:text-[#9f1239]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {locale === "bn" ? "স্টোরফ্রন্টে ফিরুন" : "Back to Store"}
          </Link>
          <span className="text-[11px] text-[#6b5349]">
            8-Digit 2-Step Protected
          </span>
        </div>
      )}
    </div>
  );

  if (compact) {
    return card;
  }

  return (
    <div className="flex min-h-screen items-center justify-center cb-pattern-bg px-3 py-6 sm:px-4 sm:py-10">
      {card}
    </div>
  );
}
