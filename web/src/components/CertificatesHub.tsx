"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  FileBadge2,
  ImagePlus,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import { BRAND_INFO } from "@/lib/i18n";
import type { Certificate, CertificateCategory, Locale } from "@/lib/types";
import { OwnerLoginCard } from "./OwnerLoginCard";

const CERT_CATEGORY_LABELS: Record<
  CertificateCategory | "all",
  { bn: string; en: string }
> = {
  all: { bn: "সব সার্টিফিকেট", en: "All Certificates" },
  "food-safety": { bn: "ফুড সেফটি ও হাইজিন", en: "Food Safety & Hygiene" },
  training: { bn: "প্রশিক্ষণ সনদ", en: "Training Certificates" },
  "business-license": { bn: "ব্যবসায়িক লাইসেন্স", en: "Business License" },
  award: { bn: "সম্মাননা ও অ্যাওয়ার্ড", en: "Awards & Recognition" },
};

const STARTER_SUGGESTIONS: Array<{
  category: CertificateCategory;
  titleBn: string;
  titleEn: string;
  issuerBn: string;
  issuerEn: string;
}> = [
  {
    category: "food-safety",
    titleBn: "ফুড সেফটি ও হাইজিন সনদ",
    titleEn: "Food Safety & Hygiene Certificate",
    issuerBn: "বাংলাদেশ নিরাপদ খাদ্য / স্বাস্থ্য প্রশিক্ষণ",
    issuerEn: "Bangladesh Food Safety / Hygiene Board",
  },
  {
    category: "training",
    titleBn: "বেকারি ও ফুড প্রসেসিং প্রশিক্ষণ সনদ",
    titleEn: "Bakery & Food Processing Training Certificate",
    issuerBn: "বিসিক / যুব উন্নয়ন অধিদপ্তর",
    issuerEn: "BSCIC / Dept. of Youth Development",
  },
  {
    category: "business-license",
    titleBn: "ট্রেড লাইসেন্স ও উদ্যোক্তা সনদ",
    titleEn: "Trade License & Entrepreneur Registration",
    issuerBn: "স্থানীয় সরকার / সিটি কর্পোরেশন",
    issuerEn: "City Corporation / Local Authority",
  },
  {
    category: "award",
    titleBn: "নারী উদ্যোক্তা সম্মাননা / অ্যাওয়ার্ড",
    titleEn: "Women Entrepreneur Recognition / Award",
    issuerBn: "উদ্যোক্তা মেলা ও কমিউনিটি সম্মাননা",
    issuerEn: "Entrepreneurship Fair & Community Award",
  },
];

export function CertificatesHub({
  initialCertificates,
  initialIsOwner = false,
}: {
  initialCertificates: Certificate[];
  initialIsOwner?: boolean;
}) {
  const [locale, setLocale] = useState<Locale>("bn");
  const [isOwner, setIsOwner] = useState(initialIsOwner);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [certificates, setCertificates] =
    useState<Certificate[]>(initialCertificates);
  const [selectedCategory, setSelectedCategory] = useState<
    CertificateCategory | "all"
  >("all");
  const [showUploadForm, setShowUploadForm] = useState<boolean>(
    initialIsOwner && initialCertificates.length === 0
  );
  const [zoomCert, setZoomCert] = useState<Certificate | null>(null);

  // Upload form states
  const [titleBn, setTitleBn] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [issuerBn, setIssuerBn] = useState("");
  const [issuerEn, setIssuerEn] = useState("");
  const [certificateNo, setCertificateNo] = useState("");
  const [issuedDate, setIssuedDate] = useState("");
  const [category, setCategory] = useState<CertificateCategory>("training");
  const [descriptionBn, setDescriptionBn] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const filtered =
    selectedCategory === "all"
      ? certificates
      : certificates.filter((c) => c.category === selectedCategory);

  function handleFileChange(file: File | null) {
    setImageFile(file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  }

  function applySuggestion(s: (typeof STARTER_SUGGESTIONS)[number]) {
    setCategory(s.category);
    setTitleBn(s.titleBn);
    setTitleEn(s.titleEn);
    setIssuerBn(s.issuerBn);
    setIssuerEn(s.issuerEn);
    if (!isOwner) {
      setShowLoginModal(true);
      return;
    }
    setShowUploadForm(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!titleBn.trim() || !issuerBn.trim()) return;
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);

    try {
      const fd = new FormData();
      fd.append("titleBn", titleBn.trim());
      fd.append("titleEn", titleEn.trim() || titleBn.trim());
      fd.append("issuerBn", issuerBn.trim());
      fd.append("issuerEn", issuerEn.trim() || issuerBn.trim());
      fd.append("certificateNo", certificateNo.trim());
      fd.append("issuedDate", issuedDate.trim());
      fd.append("category", category);
      fd.append("descriptionBn", descriptionBn.trim());
      fd.append("descriptionEn", descriptionBn.trim());
      if (imageFile) {
        fd.append("image", imageFile);
      }

      const res = await fetch("/api/certificates", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Upload failed");
      }

      setCertificates((prev) => [data.certificate, ...prev]);
      setTitleBn("");
      setTitleEn("");
      setIssuerBn("");
      setIssuerEn("");
      setCertificateNo("");
      setIssuedDate("");
      setDescriptionBn("");
      handleFileChange(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setStatusMsg(
        locale === "bn"
          ? "সার্টিফিকেট সফলভাবে যোগ করা হয়েছে!"
          : "Certificate added successfully!"
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save certificate"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/certificates?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) return;
      setCertificates((prev) => prev.filter((c) => c.id !== id));
      if (zoomCert?.id === id) setZoomCert(null);
    } catch {
      // ignore transient error
    }
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#fffbf5] text-[#2d1810]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[#f1e4d8] bg-[#fffbf5]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#f1e4d8] bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold hover:border-[#9f1239] hover:text-[#9f1239]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {locale === "bn" ? "মেনুতে ফিরুন" : "Back to Store"}
              </span>
              <span className="sm:hidden">{locale === "bn" ? "মেনু" : "Store"}</span>
            </Link>
            <img
              src="/cakeberry-logo.jpg?v=3"
              alt="RukuCakeBerry Logo"
              className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-full object-cover shadow-sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="cb-brand-animate truncate text-sm sm:text-lg font-extrabold">
                  {BRAND_INFO.name}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  <ShieldCheck className="h-3 w-3" />
                  {locale === "bn" ? "স্বীকৃতি ও সনদ" : "Verified Credentials"}
                </span>
              </div>
              <p className="truncate text-[10px] sm:text-[11px] text-[#6b5349]">
                {BRAND_INFO.websiteDomain} •{" "}
                {locale === "bn" ? BRAND_INFO.ownerBn : BRAND_INFO.ownerEn}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="flex items-center rounded-lg border border-[#f1e4d8] bg-white p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setLocale("bn")}
                className={`rounded-md px-2 py-1 transition ${
                  locale === "bn" ? "bg-[#9f1239] text-white" : "text-[#6b5349]"
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLocale("en")}
                className={`rounded-md px-2 py-1 transition ${
                  locale === "en" ? "bg-[#9f1239] text-white" : "text-[#6b5349]"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isOwner) {
                  setShowLoginModal(true);
                  return;
                }
                setShowUploadForm((prev) => !prev);
                setTimeout(() => {
                  formRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                }, 60);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#9f1239] px-3 sm:px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#be123c]"
            >
              {isOwner ? <Plus className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {locale === "bn" ? "সার্টিফিকেট যোগ করুন" : "Add Certificate"}
              </span>
              <span className="sm:hidden">{locale === "bn" ? "যোগ করুন" : "Add"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:py-8">
        {/* Hero Banner */}
        <section className="rounded-3xl border border-[#f1e4d8] bg-gradient-to-br from-[#2d1810] via-[#4a1826] to-[#9f1239] p-4 sm:p-8 text-[#fffbf5] shadow-lg">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200">
                <Award className="h-4 w-4" />
                {locale === "bn"
                  ? "গুণগত মান, প্রশিক্ষণ ও স্বীকৃতি"
                  : "Quality, Training & Official Recognition"}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
                {locale === "bn"
                  ? `${BRAND_INFO.name}-এর সার্টিফিকেট ও অর্জনসমূহ`
                  : `${BRAND_INFO.name} Certificates & Achievements`}
              </h1>
              <p className="text-xs sm:text-sm text-[#f5e6d8] leading-relaxed">
                {locale === "bn"
                  ? "উদ্যোক্তা রোকেয়া বেগমের বেকারি, ফুড প্রসেসিং প্রশিক্ষণ, হাইজিন ও ব্যবসার অনুমোদিত সার্টিফিকেটগুলো এখানে সংযুক্ত ও প্রদর্শিত থাকে।"
                  : "Official bakery, food processing training, hygiene, and entrepreneurship certificates earned by founder Rokeya Begum."}
              </p>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-xs">
              <div className="text-center">
                <div className="text-2xl font-extrabold text-amber-300">
                  {certificates.length}
                </div>
                <div className="text-[11px] text-[#f5e6d8]">
                  {locale === "bn" ? "মোট সার্টিফিকেট" : "Total Uploaded"}
                </div>
              </div>
              <div className="h-8 w-px bg-white/20" />
              <div className="text-xs space-y-0.5 text-[#f5e6d8]">
                <div className="font-bold text-amber-200">
                  100% {locale === "bn" ? "যাচাইকৃত তথ্য" : "Verified Docs"}
                </div>
                <div>{BRAND_INFO.websiteDomain}</div>
              </div>
            </div>
          </div>
        </section>

        {/* Category Filter Pills */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CERT_CATEGORY_LABELS) as Array<CertificateCategory | "all">).map(
              (cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-[#9f1239] text-white shadow-sm"
                        : "border border-[#f1e4d8] bg-white text-[#2d1810] hover:border-[#9f1239]"
                    }`}
                  >
                    {CERT_CATEGORY_LABELS[cat][locale]}
                  </button>
                );
              }
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isOwner) {
                setShowLoginModal(true);
                return;
              }
              setShowUploadForm((prev) => !prev);
            }}
            className="text-xs font-semibold text-[#9f1239] underline-offset-4 hover:underline"
          >
            {isOwner
              ? showUploadForm
                ? locale === "bn"
                  ? "আপলোড ফর্ম লুকান"
                  : "Hide Upload Form"
                : locale === "bn"
                ? "+ নতুন সার্টিফিকেট আপলোড করুন"
                : "+ Upload New Certificate"
              : locale === "bn"
              ? "🔒 মালিক লগইন করে সার্টিফিকেট যোগ করুন"
              : "🔒 Owner Login to Upload Certificate"}
          </button>
        </section>

        {/* Upload Certificate Interface (Owner Only) */}
        {isOwner && showUploadForm && (
          <section
            ref={formRef}
            className="rounded-3xl border border-[#f1e4d8] bg-white p-5 sm:p-6 cb-card-shadow"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#f1e4d8] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-[#9f1239]">
                  <FileBadge2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#2d1810]">
                    {locale === "bn"
                      ? "নতুন সার্টিফিকেট যোগ / আপলোড করুন"
                      : "Add / Upload Certificate"}
                  </h2>
                  <p className="text-xs text-[#6b5349]">
                    {locale === "bn"
                      ? "আপনার সার্টিফিকেটের ছবি আপলোড করলে কাস্টমাররা মেনু বারের এই ইন্টারফেসে দেখতে পাবেন"
                      : "Upload your certificate photo & details to showcase it publicly on RukuCakeBerry"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadForm(false)}
                className="rounded-lg p-1.5 text-[#6b5349] hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {statusMsg && (
              <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {statusMsg}
              </div>
            )}
            {errorMsg && (
              <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleUpload} className="grid gap-5 lg:grid-cols-12">
              {/* Photo Dropzone */}
              <div className="lg:col-span-4 space-y-2">
                <label className="block text-xs font-bold text-[#2d1810]">
                  {locale === "bn"
                    ? "সার্টিফিকেটের ছবি / স্ক্যান (JPG/PNG)"
                    : "Certificate Image / Scan (JPG/PNG)"}
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[#d9c3b0] bg-[#fffbf5] p-3 text-center transition hover:border-[#9f1239]"
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Certificate Preview"
                      className="h-full w-full rounded-xl object-contain"
                    />
                  ) : (
                    <div className="space-y-1.5 text-[#6b5349]">
                      <ImagePlus className="mx-auto h-8 w-8 text-[#9f1239]" />
                      <div className="text-xs font-bold text-[#2d1810]">
                        {locale === "bn"
                          ? "ছবি সিলেক্ট করতে ক্লিক করুন"
                          : "Click to upload certificate image"}
                      </div>
                      <div className="text-[11px]">
                        JPG, PNG or WEBP
                      </div>
                    </div>
                  )}
                </button>
              </div>

              {/* Fields */}
              <div className="lg:col-span-8 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                    {locale === "bn" ? "সার্টিফিকেটের নাম (বাংলা) *" : "Title (Bangla) *"}
                  </label>
                  <input
                    required
                    type="text"
                    value={titleBn}
                    onChange={(e) => setTitleBn(e.target.value)}
                    placeholder="যেমন: ফুড প্রসেসিং ও হাইজিন প্রশিক্ষণ সনদ"
                    className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                    {locale === "bn" ? "সার্টিফিকেটের নাম (ইংরেজি)" : "Title (English)"}
                  </label>
                  <input
                    type="text"
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="e.g. Food Processing & Hygiene Training"
                    className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                    {locale === "bn" ? "প্রদানকারী সংস্থা (বাংলা) *" : "Issuing Organization (Bangla) *"}
                  </label>
                  <input
                    required
                    type="text"
                    value={issuerBn}
                    onChange={(e) => setIssuerBn(e.target.value)}
                    placeholder="যেমন: বিসিক / যুব উন্নয়ন অধিদপ্তর"
                    className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                    {locale === "bn" ? "প্রদানকারী সংস্থা (ইংরেজি)" : "Issuing Organization (English)"}
                  </label>
                  <input
                    type="text"
                    value={issuerEn}
                    onChange={(e) => setIssuerEn(e.target.value)}
                    placeholder="e.g. BSCIC Bangladesh"
                    className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                    {locale === "bn" ? "ক্যাটাগরি" : "Category"}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CertificateCategory)}
                    className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                  >
                    <option value="food-safety">{CERT_CATEGORY_LABELS["food-safety"][locale]}</option>
                    <option value="training">{CERT_CATEGORY_LABELS.training[locale]}</option>
                    <option value="business-license">{CERT_CATEGORY_LABELS["business-license"][locale]}</option>
                    <option value="award">{CERT_CATEGORY_LABELS.award[locale]}</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                      {locale === "bn" ? "সনদ নম্বর" : "Certificate No"}
                    </label>
                    <input
                      type="text"
                      value={certificateNo}
                      onChange={(e) => setCertificateNo(e.target.value)}
                      placeholder="CERT-2026-01"
                      className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                      {locale === "bn" ? "তারিখ / বছর" : "Issue Date"}
                    </label>
                    <input
                      type="text"
                      value={issuedDate}
                      onChange={(e) => setIssuedDate(e.target.value)}
                      placeholder="2025 / Jan 2026"
                      className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#2d1810]">
                    {locale === "bn" ? "সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)" : "Short Description (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={descriptionBn}
                    onChange={(e) => setDescriptionBn(e.target.value)}
                    placeholder={
                      locale === "bn"
                        ? "যেমন: স্বাস্থ্যসম্মত উপায়ে কেক ও স্ন্যাকস তৈরির বিশেষ প্রশিক্ষণ"
                        : "e.g. Certified training on hygienic homemade baking and food processing"
                    }
                    className="w-full rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#9f1239] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#be123c] disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    {submitting
                      ? locale === "bn"
                        ? "আপলোড হচ্ছে..."
                        : "Saving..."
                      : locale === "bn"
                      ? "সার্টিফিকেট সেভ করুন"
                      : "Save Certificate"}
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {/* Uploaded Certificates Grid OR Guided Starter Cards */}
        {filtered.length > 0 ? (
          <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((cert) => (
              <article
                key={cert.id}
                className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#f1e4d8] bg-white cb-card-shadow transition hover:-translate-y-0.5"
              >
                <div>
                  {cert.imageUrl ? (
                    <button
                      type="button"
                      onClick={() => setZoomCert(cert)}
                      className="group relative block aspect-[4/3] w-full overflow-hidden border-b border-[#f1e4d8] bg-[#fffbf5]"
                    >
                      <img
                        src={cert.imageUrl}
                        alt={locale === "bn" ? cert.titleBn : cert.titleEn}
                        className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-[1.02]"
                      />
                      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[#2d1810]/85 px-2.5 py-1 text-[10px] font-semibold text-white">
                        <ZoomIn className="h-3 w-3" />
                        {locale === "bn" ? "বড় করে দেখুন" : "Zoom"}
                      </span>
                    </button>
                  ) : (
                    <div className="flex aspect-[4/3] flex-col items-center justify-center border-b border-[#f1e4d8] bg-gradient-to-br from-rose-50 to-amber-50 p-6 text-center">
                      <Award className="h-12 w-12 text-[#9f1239]" />
                      <span className="mt-2 text-xs font-bold text-[#2d1810]">
                        {locale === "bn" ? cert.issuerBn : cert.issuerEn}
                      </span>
                    </div>
                  )}

                  <div className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-[#9f1239]">
                        {CERT_CATEGORY_LABELS[cert.category][locale]}
                      </span>
                      {cert.verified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <ShieldCheck className="h-3 w-3" />
                          {locale === "bn" ? "যাচাইকৃত" : "Verified"}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#2d1810] leading-snug">
                      {locale === "bn" ? cert.titleBn : cert.titleEn}
                    </h3>
                    <p className="text-xs font-semibold text-[#6b5349]">
                      {locale === "bn" ? cert.issuerBn : cert.issuerEn}
                    </p>
                    {(cert.descriptionBn || cert.descriptionEn) && (
                      <p className="text-xs text-[#6b5349] leading-relaxed">
                        {locale === "bn" ? cert.descriptionBn : cert.descriptionEn}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#f1e4d8] bg-[#fffbf5] px-4 py-2.5 text-[11px] text-[#6b5349]">
                  <div className="space-x-2">
                    {cert.certificateNo && (
                      <span className="font-mono font-semibold text-[#2d1810]">
                        #{cert.certificateNo}
                      </span>
                    )}
                    {cert.issuedDate && <span>• {cert.issuedDate}</span>}
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(cert.id)}
                      title={locale === "bn" ? "মুছে ফেলুন" : "Delete"}
                      className="rounded-lg p-1 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section className="space-y-4">
            <div className="rounded-3xl border border-dashed border-[#d9c3b0] bg-white p-6 text-center">
              <Award className="mx-auto h-10 w-10 text-[#9f1239]" />
              <h3 className="mt-2 text-base font-bold text-[#2d1810]">
                {locale === "bn"
                  ? "এখনো কোনো সার্টিফিকেট আপলোড করা হয়নি"
                  : "No certificates uploaded yet"}
              </h3>
              <p className="mt-1 text-xs text-[#6b5349]">
                {locale === "bn"
                  ? "উপরের ফর্মে অথবা নিচের যেকোনো কার্ডে ক্লিক করে আপনার সার্টিফিকেটের ছবি ও তথ্য যোগ করুন।"
                  : "Use the form above or click any template card below to upload your official certificate."}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STARTER_SUGGESTIONS.map((item) => (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => applySuggestion(item)}
                  className="flex flex-col justify-between rounded-2xl border border-[#f1e4d8] bg-white p-4 text-left cb-card-shadow transition hover:border-[#9f1239]"
                >
                  <div className="space-y-1.5">
                    <span className="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                      {CERT_CATEGORY_LABELS[item.category][locale]}
                    </span>
                    <div className="text-sm font-bold text-[#2d1810]">
                      {locale === "bn" ? item.titleBn : item.titleEn}
                    </div>
                    <div className="text-[11px] text-[#6b5349]">
                      {locale === "bn" ? item.issuerBn : item.issuerEn}
                    </div>
                  </div>
                  <div className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#9f1239]">
                    <Plus className="h-3.5 w-3.5" />
                    {locale === "bn" ? "এই সনদ যোগ করুন" : "Upload This"}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Owner Login Modal for Certificate Management */}
      {showLoginModal && (
        <div
          onClick={() => setShowLoginModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl"
          >
            <button
              type="button"
              onClick={() => setShowLoginModal(false)}
              className="absolute right-3 top-3 z-10 rounded-xl bg-stone-100 p-1.5 text-[#6b5349] hover:bg-stone-200"
            >
              <X className="h-4 w-4" />
            </button>
            <OwnerLoginCard
              compact
              onSuccess={() => {
                setIsOwner(true);
                setShowLoginModal(false);
                setShowUploadForm(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Fullscreen Certificate Lightbox */}
      {zoomCert && zoomCert.imageUrl && (
        <div
          onClick={() => setZoomCert(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white p-3 sm:p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-4 border-b border-[#f1e4d8] pb-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#2d1810]">
                  {locale === "bn" ? zoomCert.titleBn : zoomCert.titleEn}
                </h3>
                <p className="text-xs text-[#6b5349]">
                  {locale === "bn" ? zoomCert.issuerBn : zoomCert.issuerEn}
                  {zoomCert.certificateNo ? ` • #${zoomCert.certificateNo}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomCert(null)}
                className="rounded-xl bg-stone-100 p-2 hover:bg-stone-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={zoomCert.imageUrl}
              alt={locale === "bn" ? zoomCert.titleBn : zoomCert.titleEn}
              className="max-h-[75vh] w-full rounded-2xl object-contain bg-[#fffbf5]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
