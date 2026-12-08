"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Facebook,
  ImagePlus,
  KeyRound,
  Sparkles,
  Upload,
  Wrench,
} from "lucide-react";
import { CATEGORY_LABELS } from "@/lib/i18n";
import { PasswordInput } from "./PasswordInput";
import type {
  CategorySlug,
  FacebookAutoPostResult,
  Locale,
  Product,
} from "@/lib/types";

export function ProductUploadStudio({
  locale,
  onProductCreated,
  externalAutoPostResult,
}: {
  locale: Locale;
  onProductCreated: () => Promise<void>;
  externalAutoPostResult?: FacebookAutoPostResult | null;
}) {
  // Upload form state
  const [nameBn, setNameBn] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [category, setCategory] = useState<CategorySlug>("winter-cakes");
  const [priceBdt, setPriceBdt] = useState("650");
  const [unitLabelBn, setUnitLabelBn] = useState("১ পাউন্ড");
  const [unitLabelEn, setUnitLabelEn] = useState("1 Pound");
  const [stock, setStock] = useState("15");
  const [descriptionBn, setDescriptionBn] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [isWinterSpecial, setIsWinterSpecial] = useState(true);
  const [autoPostToFacebook, setAutoPostToFacebook] = useState(true);
  const [fbTone, setFbTone] = useState<"warm" | "offer" | "urgent">("warm");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastCreatedProduct, setLastCreatedProduct] = useState<Product | null>(null);
  const [autoPostResult, setAutoPostResult] =
    useState<FacebookAutoPostResult | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);

  // Facebook Graph API config state
  const [fbConfigured, setFbConfigured] = useState(false);
  const [maskedToken, setMaskedToken] = useState("");
  const [pageId, setPageId] = useState("");
  const [pageAccessToken, setPageAccessToken] = useState("");
  const [publicBaseUrl, setPublicBaseUrl] = useState("https://www.rukucakeberry.com");
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/facebook/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setFbConfigured(Boolean(d.configured));
        if (d.maskedToken) setMaskedToken(String(d.maskedToken));
        if (d.pageId) setPageId(String(d.pageId));
        if (d.publicBaseUrl) setPublicBaseUrl(String(d.publicBaseUrl));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (externalAutoPostResult) {
      setAutoPostResult(externalAutoPostResult);
    }
  }, [externalAutoPostResult]);

  function handleFileChange(file: File | null) {
    setImageFile(file);
    if (!file) {
      setImagePreview(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (uploading) return;
    setUploading(true);
    setUploadError(null);

    try {
      const form = new FormData();
      form.append("nameBn", nameBn);
      form.append("nameEn", nameEn);
      form.append(
        "descriptionBn",
        descriptionBn.trim() || `${nameBn} — রোকেয়া বেগমের হাতে তৈরি।`
      );
      form.append(
        "descriptionEn",
        descriptionEn.trim() || `${nameEn} — freshly handcrafted by Rokeya Begum.`
      );
      form.append("category", category);
      form.append("priceBdt", priceBdt);
      form.append("unitLabelBn", unitLabelBn);
      form.append("unitLabelEn", unitLabelEn);
      form.append("stock", stock);
      form.append("isWinterSpecial", String(isWinterSpecial));
      form.append("isFeatured", "true");
      form.append("autoPostToFacebook", String(autoPostToFacebook));
      form.append("fbTone", fbTone);
      if (imageFile) {
        form.append("image", imageFile);
      }

      const res = await fetch("/api/products", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Upload failed");
      }

      setLastCreatedProduct(data.product as Product);
      setAutoPostResult((data.facebookAutoPost ?? null) as FacebookAutoPostResult | null);
      setNameBn("");
      setNameEn("");
      setDescriptionBn("");
      setDescriptionEn("");
      setImageFile(null);
      setImagePreview(null);
      await onProductCreated();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveFacebookConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    setConfigSavedMsg(null);
    try {
      const res = await fetch("/api/facebook/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pageId, pageAccessToken, publicBaseUrl }),
      });
      const data = await res.json();
      if (res.ok) {
        setFbConfigured(Boolean(data.configured));
        if (data.maskedToken) setMaskedToken(String(data.maskedToken));
        setPageAccessToken("");
        setConfigSavedMsg(
          locale === "bn"
            ? "ফেসবুক পেজ সংযোগ সেভ হয়েছে! এখন প্রোডাক্ট আপলোড করলেই অটো লাইভ পোস্ট হবে।"
            : "Facebook Page connection saved! New uploads with Auto-Post enabled will publish live."
        );
      }
    } finally {
      setSavingConfig(false);
    }
  }

  function copyPostText(text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 1800);
  }

  return (
    <section className="rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-6 cb-card-shadow space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f1e4d8] pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-[#9f1239] text-white">
            <Bot className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#2d1810]">
              {locale === "bn"
                ? "নতুন প্রোডাক্ট আপলোড + Agentic AI ফেসবুক অটো-পোস্ট"
                : "Upload New Product + Agentic AI Facebook Auto-Poster"}
            </h2>
            <p className="text-xs text-[#6b5349]">
              {locale === "bn"
                ? "প্রোডাক্ট আপলোড করার সময় টিক চিহ্ন অন রাখলে Agentic AI সাথে সাথে ফেসবুক পেজের পোস্ট, হ্যাশট্যাগ ও ট্র্যাকিং লিংক তৈরি/পাবলিশ করবে"
                : "Upload a product and toggle Auto-Post — Agentic AI writes the bilingual caption, creates UTM tracking, and publishes to your Facebook Page"}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
            fbConfigured
              ? "bg-emerald-100 text-emerald-900 border border-emerald-200"
              : "bg-amber-100 text-amber-900 border border-amber-200"
          }`}
        >
          <Facebook className="h-3.5 w-3.5" />
          {fbConfigured
            ? locale === "bn"
              ? "FB পেজ লাইভ সংযুক্ত"
              : "FB Page Live Connected"
            : locale === "bn"
            ? "FB প্রিভিউ মোড (টোকেন দিন)"
            : "FB Preview Mode (Add Token)"}
        </span>
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
        {/* Left: Product Upload + AI Auto-Post Form */}
        <form
          onSubmit={handleUploadSubmit}
          className="min-w-0 lg:col-span-7 space-y-3 rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] p-3.5 sm:p-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="flex h-20 w-20 shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#9f1239]/40 bg-white text-[10px] font-semibold text-[#9f1239] hover:border-[#9f1239]">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="h-full w-full object-contain"
                />
              ) : (
                <>
                  <ImagePlus className="h-5 w-5 mb-1" />
                  <span>{locale === "bn" ? "ছবি দিন" : "Photo"}</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
            </label>

            <div className="flex-1 grid gap-2 sm:grid-cols-2">
              <input
                required
                type="text"
                value={nameBn}
                onChange={(e) => setNameBn(e.target.value)}
                placeholder={
                  locale === "bn"
                    ? "প্রোডাক্টের নাম (বাংলা) যেমন: পাটিসাপটা পিঠা"
                    : "Product Name (Bangla)"
                }
                className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
              <input
                required
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder={
                  locale === "bn"
                    ? "Product Name (English) e.g. Patishapta Pitha"
                    : "Product Name (English)"
                }
                className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-4">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CategorySlug)}
              className="sm:col-span-2 rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none"
            >
              {(Object.keys(CATEGORY_LABELS) as Array<CategorySlug | "all">)
                .filter((k): k is CategorySlug => k !== "all")
                .map((slug) => (
                  <option key={slug} value={slug}>
                    {CATEGORY_LABELS[slug][locale]}
                  </option>
                ))}
            </select>
            <input
              required
              type="number"
              min={10}
              value={priceBdt}
              onChange={(e) => setPriceBdt(e.target.value)}
              placeholder="Price ৳"
              className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
            />
            <input
              required
              type="number"
              min={0}
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              placeholder="Stock"
              className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={unitLabelBn}
              onChange={(e) => setUnitLabelBn(e.target.value)}
              placeholder="পরিমাণ (বাংলা) যেমন: ৬ পিস"
              className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none"
            />
            <input
              type="text"
              value={unitLabelEn}
              onChange={(e) => setUnitLabelEn(e.target.value)}
              placeholder="Unit (English) e.g. 6 pcs"
              className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none"
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <textarea
              rows={2}
              value={descriptionBn}
              onChange={(e) => setDescriptionBn(e.target.value)}
              placeholder={
                locale === "bn"
                  ? "বিবরণ (বাংলা) — যেমন: খাঁটি ক্ষীর ও গুড় দিয়ে তৈরি"
                  : "Description (Bangla)"
              }
              className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
            />
            <textarea
              rows={2}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
              placeholder="Description (English)"
              className="rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
            />
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3">
            <label className="flex items-center gap-2 text-xs font-bold text-blue-950 cursor-pointer">
              <input
                type="checkbox"
                checked={autoPostToFacebook}
                onChange={(e) => setAutoPostToFacebook(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              <span>
                {locale === "bn"
                  ? "আপলোড হলেই Agentic AI দিয়ে Facebook পোস্ট তৈরি/পাবলিশ করুন"
                  : "Auto-Post to Facebook Page via Agentic AI on Upload"}
              </span>
            </label>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-[11px] font-semibold text-[#2d1810]">
                <input
                  type="checkbox"
                  checked={isWinterSpecial}
                  onChange={(e) => setIsWinterSpecial(e.target.checked)}
                  className="accent-amber-600"
                />
                {locale === "bn" ? "শীতের স্পেশাল" : "Winter"}
              </label>

              <select
                value={fbTone}
                onChange={(e) =>
                  setFbTone(e.target.value as "warm" | "offer" | "urgent")
                }
                className="rounded-lg border border-blue-200 bg-white px-2 py-1 text-[11px] font-semibold text-blue-900"
              >
                <option value="warm">
                  {locale === "bn" ? "টোন: ঘরোয়া ভালোবাসা" : "Tone: Warm"}
                </option>
                <option value="offer">
                  {locale === "bn" ? "টোন: ফ্রি ডেলিভারি অফার" : "Tone: Offer"}
                </option>
                <option value="urgent">
                  {locale === "bn" ? "টোন: সীমিত স্টক" : "Tone: Urgent"}
                </option>
              </select>
            </div>
          </div>

          {uploadError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {uploadError}
            </div>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#9f1239] py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#be123c] disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            {uploading
              ? "..."
              : autoPostToFacebook
              ? locale === "bn"
                ? "প্রোডাক্ট আপলোড + AI ফেসবুক পোস্ট করুন"
                : "Upload Product & Run AI FB Auto-Post"
              : locale === "bn"
              ? "প্রোডাক্ট আপলোড করুন"
              : "Upload Product"}
          </button>
        </form>

        {/* Right: Facebook Page API Connection + How-To Guide */}
        <div className="min-w-0 lg:col-span-5 space-y-4">
          <form
            onSubmit={handleSaveFacebookConfig}
            className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-2.5"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-blue-950">
              <KeyRound className="h-4 w-4 text-blue-700" />
              <span>
                {locale === "bn"
                  ? "Facebook পেজ সংযোগ (অটো লাইভ পোস্টের জন্য)"
                  : "Connect Facebook Page (For Live Auto-Publishing)"}
              </span>
            </div>
            <p className="text-[11px] text-blue-900/80 leading-relaxed">
              {locale === "bn"
                ? "১) developers.facebook.com এ একটি App তৈরি করে Graph API Explorer থেকে আপনার পেজের `pages_manage_posts` টোকেন নিন। ২) নিচে Page ID ও Token বসিয়ে সেভ করুন — এরপর যেকোনো প্রোডাক্ট আপলোড করলেই ছবি সহ সরাসরি পেজে পোস্ট হয়ে যাবে!"
                : "1) Create an app at developers.facebook.com and generate a Page Access Token with `pages_manage_posts`. 2) Paste your Page ID & Token below — every new upload will post straight to your Facebook Page with the photo!"}
            </p>

            {configSavedMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-900">
                {configSavedMsg}
              </div>
            )}

            <input
              required
              type="text"
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              placeholder="Facebook Page ID (e.g. 123456789012345)"
              className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs outline-none"
            />
            <PasswordInput
              required={!fbConfigured}
              value={pageAccessToken}
              onChange={(e) => setPageAccessToken(e.target.value)}
              placeholder={
                fbConfigured
                  ? `${maskedToken || "••••••••"} (Leave blank to keep saved token)`
                  : "Facebook Page Access Token (EAA...)"
              }
              showLabel={locale === "bn" ? "টোকেন দেখুন" : "Show token"}
              hideLabel={locale === "bn" ? "টোকেন লুকান" : "Hide token"}
              className="w-full rounded-xl border border-blue-200 bg-white py-2 pl-3 pr-9 text-xs outline-none"
            />
            <input
              type="text"
              value={publicBaseUrl}
              onChange={(e) => setPublicBaseUrl(e.target.value)}
              placeholder="Website URL (e.g. https://www.rukucakeberry.com)"
              className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              disabled={savingConfig}
              className="w-full rounded-xl bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {savingConfig
                ? "..."
                : locale === "bn"
                ? "Facebook পেজ সংযোগ সেভ করুন"
                : "Save Facebook Page Connection"}
            </button>
          </form>

          {/* Latest Upload + AI Agent Trace */}
          {(lastCreatedProduct || autoPostResult) && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-bold text-emerald-950">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {autoPostResult?.publishedLive
                    ? locale === "bn"
                      ? `লাইভ FB পোস্ট সম্পন্ন (${autoPostResult.facebookPostId})`
                      : `Published Live (${autoPostResult.facebookPostId})`
                    : locale === "bn"
                    ? "প্রোডাক্ট ও AI ফেসবুক পোস্ট রেডি!"
                    : "Product Saved & AI FB Post Ready!"}
                </span>
                <Sparkles className="h-4 w-4 text-amber-600" />
              </div>

              {autoPostResult?.toolsUsed && (
                <div className="flex flex-wrap gap-1">
                  {autoPostResult.toolsUsed.map((tr, i) => (
                    <span
                      key={`${tr.tool}-${i}`}
                      className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-700 border border-emerald-200"
                    >
                      <Wrench className="h-2.5 w-2.5" /> {tr.tool}
                    </span>
                  ))}
                </div>
              )}

              {autoPostResult && (
                <>
                  <p className="whitespace-pre-line rounded-xl bg-white p-2.5 text-[11px] text-[#2d1810] border border-emerald-200 [overflow-wrap:anywhere]">
                    {locale === "bn"
                      ? autoPostResult.captionBn
                      : autoPostResult.captionEn}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      copyPostText(
                        `${
                          locale === "bn"
                            ? autoPostResult.captionBn
                            : autoPostResult.captionEn
                        }\n\n${autoPostResult.campaign.hashtags}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 border border-emerald-300"
                  >
                    {copiedCaption ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedCaption
                      ? locale === "bn"
                        ? "কপি হয়েছে"
                        : "Copied"
                      : locale === "bn"
                      ? "পোস্ট কপি করুন"
                      : "Copy FB Post"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
