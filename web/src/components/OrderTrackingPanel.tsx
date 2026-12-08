"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  ClipboardList,
  MapPin,
  PackageCheck,
  PackageSearch,
  Phone,
  RefreshCw,
  ShoppingBag,
  Truck,
  User,
  XCircle,
} from "lucide-react";
import { ORDER_STATUS_LABELS, UI_TEXT } from "@/lib/i18n";
import type { Locale, Order, OrderStatus } from "@/lib/types";

const TIMELINE_STEPS: Array<{
  status: Exclude<OrderStatus, "cancelled">;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  icon: typeof ClipboardList;
}> = [
  {
    status: "pending",
    labelBn: "অর্ডার গ্রহণ",
    labelEn: "Order Placed",
    descBn: "আপনার অর্ডারটি RukuCakeBerry কিচেনে পৌঁছেছে",
    descEn: "Received by RukuCakeBerry kitchen",
    icon: ClipboardList,
  },
  {
    status: "confirmed",
    labelBn: "নিশ্চিত হয়েছে",
    labelEn: "Confirmed",
    descBn: "রোকেয়া বেগম অর্ডারটি যাচাই ও নিশ্চিত করেছেন",
    descEn: "Verified & confirmed by Rokeya Begum",
    icon: CheckCircle2,
  },
  {
    status: "preparing",
    labelBn: "তৈরি হচ্ছে",
    labelEn: "Baking / Preparing",
    descBn: "ফ্রেশ উপকরণে আপনার কেক/স্ন্যাকস তৈরি চলছে",
    descEn: "Freshly baking & packing your items",
    icon: ChefHat,
  },
  {
    status: "out_for_delivery",
    labelBn: "ডেলিভারির পথে",
    labelEn: "Out for Delivery",
    descBn: "রাইডার আপনার ঠিকানায় রওনা দিয়েছেন (COD)",
    descEn: "Rider is on the way (Cash on Delivery)",
    icon: Truck,
  },
  {
    status: "delivered",
    labelBn: "ডেলিভারি সম্পন্ন",
    labelEn: "Delivered",
    descBn: "অর্ডার সফলভাবে হস্তান্তর করা হয়েছে",
    descEn: "Delivered successfully",
    icon: PackageCheck,
  },
];

function formatDateTime(iso: string, locale: Locale): string {
  try {
    return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getEtaBanner(status: OrderStatus, locale: Locale): string {
  switch (status) {
    case "pending":
      return locale === "bn"
        ? "আনুমানিক ডেলিভারি: ৪০–৬০ মিনিট • কনফার্মেশনের অপেক্ষায়"
        : "Estimated delivery: 40–60 mins • Awaiting confirmation";
    case "confirmed":
      return locale === "bn"
        ? "আনুমানিক ডেলিভারি: ৩৫–৫০ মিনিট • কিচেন প্রস্তুতি শুরু হচ্ছে"
        : "Estimated delivery: 35–50 mins • Kitchen prep starting";
    case "preparing":
      return locale === "bn"
        ? "আনুমানিক ডেলিভারি: ২৫–৪০ মিনিট • গরম ও ফ্রেশ তৈরি হচ্ছে"
        : "Estimated delivery: 25–40 mins • Freshly preparing now";
    case "out_for_delivery":
      return locale === "bn"
        ? "রাইডার পথে আছেন! ১০–২০ মিনিটের মধ্যে পৌঁছে যাবে"
        : "Rider on the way! Arriving in ~10–20 mins";
    case "delivered":
      return locale === "bn"
        ? "RukuCakeBerry-এর সাথে থাকার জন্য ধন্যবাদ! প্রতিটি কামড়ে মিষ্টি ভালোবাসা।"
        : "Thank you for ordering from RukuCakeBerry! Sweet love in every bite.";
    case "cancelled":
      return locale === "bn"
        ? "এই অর্ডারটি বাতিল করা হয়েছে।"
        : "This order has been cancelled.";
  }
}

export function OrderTrackingPanel({
  locale,
  autoTrackCode,
}: {
  locale: Locale;
  autoTrackCode?: string | null;
}) {
  const t = UI_TEXT[locale];
  const [trackInput, setTrackInput] = useState("");
  const [trackedOrders, setTrackedOrders] = useState<Order[] | null>(null);
  const [loading, setLoading] = useState(false);

  async function fetchOrders(query: string) {
    const clean = query.trim();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/orders?q=${encodeURIComponent(clean)}`);
      const data = await res.json();
      setTrackedOrders((data.orders ?? []) as Order[]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (autoTrackCode) {
      setTrackInput(autoTrackCode);
      fetchOrders(autoTrackCode);
    }
  }, [autoTrackCode]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    fetchOrders(trackInput);
  }

  return (
    <div className="rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-5 cb-card-shadow">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-900">
            <PackageSearch className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-[#2d1810]">{t.trackTitle}</h3>
            <p className="text-xs text-[#6b5349]">
              {locale === "bn"
                ? "লাইভ টাইমলাইন, আইটেম রিসিট ও ডেলিভারি আপডেট"
                : "Live delivery timeline, itemized receipt & status updates"}
            </p>
          </div>
        </div>

        {trackedOrders && trackedOrders.length > 0 && (
          <button
            type="button"
            onClick={() => fetchOrders(trackInput)}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-xl border border-[#f1e4d8] bg-[#fffbf5] px-2.5 py-1.5 text-[11px] font-semibold text-[#2d1810] hover:border-[#9f1239] hover:text-[#9f1239]"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            {locale === "bn" ? "রিফ্রেশ" : "Refresh"}
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={trackInput}
          onChange={(e) => setTrackInput(e.target.value)}
          placeholder={t.trackPlaceholder}
          className="min-w-0 flex-1 rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] px-3.5 sm:px-4 py-2.5 text-sm outline-none focus:border-[#9f1239]"
        />
        <button
          type="submit"
          disabled={loading}
          className="shrink-0 rounded-2xl bg-[#2d1810] px-3.5 sm:px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4a2b1f] disabled:opacity-60"
        >
          {loading ? "..." : t.trackButton}
        </button>
      </form>

      {trackedOrders && (
        <div className="mt-4 space-y-4">
          {trackedOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#f1e4d8] bg-[#fffbf5] p-4 text-center text-xs text-[#6b5349]">
              {locale === "bn"
                ? "কোনো অর্ডার পাওয়া যায়নি। সঠিক অর্ডার কোড (যেমন CB-1001) বা ফোন নম্বর দিন।"
                : "No matching orders found. Check your Order Code (e.g. CB-1001) or phone number."}
            </div>
          ) : (
            trackedOrders.map((ord) => {
              const stepIdx = TIMELINE_STEPS.findIndex(
                (s) => s.status === ord.status
              );
              const progressPct =
                ord.status === "cancelled"
                  ? 0
                  : Math.max(20, ((stepIdx + 1) / TIMELINE_STEPS.length) * 100);

              return (
                <div
                  key={ord.id}
                  className="rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] p-4 space-y-4"
                >
                  {/* Top Summary Bar */}
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f1e4d8] pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold text-[#2d1810]">
                          {ord.orderCode}
                        </span>
                        <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-900">
                          {ord.sourceChannel}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[#6b5349]">
                        <Clock className="h-3 w-3" />
                        <span>
                          {locale === "bn" ? "অর্ডার:" : "Placed:"}{" "}
                          {formatDateTime(ord.createdAt, locale)}
                        </span>
                      </div>
                    </div>

                    <div className="sm:text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                          ord.status === "delivered"
                            ? "bg-emerald-100 text-emerald-900"
                            : ord.status === "cancelled"
                            ? "bg-stone-200 text-stone-700"
                            : "bg-rose-100 text-[#9f1239]"
                        }`}
                      >
                        {ORDER_STATUS_LABELS[ord.status][locale]}
                      </span>
                      <div className="mt-1 text-xs font-bold text-[#2d1810]">
                        ৳{ord.totalBdt} ({ord.paymentMethod})
                      </div>
                    </div>
                  </div>

                  {/* ETA & Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#9f1239]">
                      <span>{getEtaBanner(ord.status, locale)}</span>
                      {ord.status !== "cancelled" && (
                        <span>{Math.round(progressPct)}%</span>
                      )}
                    </div>
                    {ord.status !== "cancelled" ? (
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#f1e4d8]">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            ord.status === "delivered"
                              ? "bg-emerald-600"
                              : "bg-[#9f1239]"
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 rounded-xl bg-stone-200/70 p-2 text-xs text-stone-700">
                        <XCircle className="h-4 w-4 shrink-0" />
                        <span>{getEtaBanner("cancelled", locale)}</span>
                      </div>
                    )}
                  </div>

                  {/* 5-Step Vertical Timeline */}
                  {ord.status !== "cancelled" && (
                    <div className="space-y-2.5 pl-1">
                      {TIMELINE_STEPS.map((step, idx) => {
                        const Icon = step.icon;
                        const completed = idx < stepIdx || ord.status === "delivered";
                        const active = idx === stepIdx && ord.status !== "delivered";
                        return (
                          <div key={step.status} className="flex items-start gap-3">
                            <div
                              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] ${
                                completed
                                  ? "border-emerald-600 bg-emerald-600 text-white"
                                  : active
                                  ? "border-[#9f1239] bg-[#9f1239] text-white ring-4 ring-rose-100"
                                  : "border-[#d6c2b4] bg-white text-[#9c8477]"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-xs font-bold ${
                                  completed
                                    ? "text-emerald-800"
                                    : active
                                    ? "text-[#9f1239]"
                                    : "text-[#9c8477]"
                                }`}
                              >
                                {locale === "bn" ? step.labelBn : step.labelEn}
                                {active && (
                                  <span className="ml-2 inline-block rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#9f1239]">
                                    {locale === "bn" ? "চলমান" : "Current"}
                                  </span>
                                )}
                              </div>
                              {(active || completed) && (
                                <div className="text-[11px] text-[#6b5349]">
                                  {locale === "bn" ? step.descBn : step.descEn}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Customer & Delivery Details */}
                  <div className="rounded-xl border border-[#f1e4d8] bg-white p-3 text-xs space-y-1.5">
                    <div className="font-bold text-[#2d1810]">
                      {locale === "bn" ? "ডেলিভারি তথ্য" : "Delivery Details"}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[#6b5349]">
                      <User className="h-3.5 w-3.5 shrink-0 text-[#9f1239]" />
                      <span>{ord.customerName}</span>
                      <span>•</span>
                      <Phone className="h-3 w-3 shrink-0" />
                      <span>{ord.phone}</span>
                    </div>
                    <div className="flex items-start gap-1.5 text-[#6b5349]">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9f1239]" />
                      <span>
                        {ord.area} — {ord.address}
                      </span>
                    </div>
                    {ord.notes && (
                      <div className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                        {locale === "bn" ? "নোট:" : "Note:"} {ord.notes}
                      </div>
                    )}
                  </div>

                  {/* Itemized Breakdown */}
                  <div className="rounded-xl border border-[#f1e4d8] bg-white p-3 text-xs space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-[#2d1810]">
                      <ShoppingBag className="h-3.5 w-3.5 text-[#9f1239]" />
                      <span>
                        {locale === "bn"
                          ? `অর্ডারকৃত আইটেম (${ord.items.length})`
                          : `Ordered Items (${ord.items.length})`}
                      </span>
                    </div>
                    <div className="divide-y divide-[#f1e4d8]">
                      {ord.items.map((item, idx) => (
                        <div
                          key={`${item.productId}-${idx}`}
                          className="flex items-center justify-between gap-2 py-1.5"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#2d1810]">
                              {item.quantity}×{" "}
                              {locale === "bn" ? item.nameBn : item.nameEn}
                            </span>
                            <span className="ml-1.5 text-[11px] text-[#6b5349]">
                              (@ ৳{item.unitPriceBdt})
                            </span>
                          </div>
                          <span className="shrink-0 font-bold text-[#2d1810]">
                            ৳{item.lineTotalBdt}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-[#f1e4d8] pt-2 space-y-1 text-[11px] text-[#6b5349]">
                      <div className="flex justify-between">
                        <span>{t.subtotal}</span>
                        <span>৳{ord.subtotalBdt}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t.deliveryFee}</span>
                        <span>
                          {ord.deliveryFeeBdt === 0 ? "FREE" : `৳${ord.deliveryFeeBdt}`}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1 text-xs font-extrabold text-[#9f1239]">
                        <span>{t.total}</span>
                        <span>৳{ord.totalBdt}</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-[#9c8477]">
                      {locale === "bn" ? "সর্বশেষ আপডেট:" : "Last updated:"}{" "}
                      {formatDateTime(ord.updatedAt, locale)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
