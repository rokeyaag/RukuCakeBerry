"use client";

import { useEffect, useState } from "react";
import { MessageSquarePlus, Star } from "lucide-react";
import type { Locale, Product, ProductReview } from "@/lib/types";

type EnrichedReview = ProductReview & {
  productNameBn?: string;
  productNameEn?: string;
};

export function CustomerReviewsSection({
  locale,
  products,
  onProductUpdated,
}: {
  locale: Locale;
  products: Product[];
  onProductUpdated: (updated: Product) => void;
}) {
  const [reviews, setReviews] = useState<EnrichedReview[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>(
    products[0]?.id ?? "cb-01"
  );
  const [reviewerName, setReviewerName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);

  useEffect(() => {
    fetch("/api/reviews")
      .then((r) => r.json())
      .then((d) => setReviews((d.reviews ?? []) as EnrichedReview[]))
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProductId || submitting) return;
    setSubmitting(true);
    setSubmittedOk(false);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProductId,
          reviewerName,
          rating,
          comment,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          review: ProductReview;
          product: Product;
        };
        onProductUpdated(data.product);
        setReviews((prev) => [
          {
            ...data.review,
            productNameBn: data.product.nameBn,
            productNameEn: data.product.nameEn,
          },
          ...prev,
        ]);
        setReviewerName("");
        setComment("");
        setRating(5);
        setSubmittedOk(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="reviews" className="mx-auto max-w-7xl px-3 sm:px-4 py-6">
      <div className="rounded-3xl border border-[#f1e4d8] bg-white p-4 sm:p-6 cb-card-shadow">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#f1e4d8] pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <Star className="h-5 w-5 fill-amber-500 text-amber-600" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#2d1810]">
                {locale === "bn"
                  ? "কাস্টমার রিভিউ ও রেটিং"
                  : "Customer Reviews & Ratings"}
              </h2>
              <p className="text-xs text-[#6b5349]">
                {locale === "bn"
                  ? "RukuCakeBerry-এর স্বাদ ও মান সম্পর্কে কাস্টমারদের মতামত পড়ুন এবং আপনার রিভিউ দিন"
                  : "Read verified customer feedback and share your review for any RukuCakeBerry item"}
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Recent Reviews Grid */}
          <div className="min-w-0 lg:col-span-7 grid gap-3 sm:grid-cols-2">
            {reviews.slice(0, 6).map((rev) => (
              <div
                key={rev.id}
                className="flex flex-col justify-between rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] p-4 text-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#2d1810]">
                      {rev.reviewerName}
                    </span>
                    <span className="text-amber-500 font-bold">
                      {"★".repeat(rev.rating)}
                    </span>
                  </div>
                  {(rev.productNameBn || rev.productNameEn) && (
                    <div className="mt-0.5 text-[11px] font-semibold text-[#9f1239]">
                      {locale === "bn" ? rev.productNameBn : rev.productNameEn}
                    </div>
                  )}
                  <p className="mt-2 text-[#6b5349] leading-relaxed">
                    “{rev.comment}”
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Direct Review Submission Box */}
          <form
            onSubmit={handleSubmit}
            className="min-w-0 lg:col-span-5 rounded-2xl border border-[#f1e4d8] bg-[#fffbf5] p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#2d1810]">
              <MessageSquarePlus className="h-4 w-4 text-[#9f1239]" />
              <span>
                {locale === "bn" ? "আপনার রিভিউ লিখুন" : "Write a Review"}
              </span>
            </div>

            {submittedOk && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                {locale === "bn"
                  ? "ধন্যবাদ! আপনার রিভিউ যোগ করা হয়েছে।"
                  : "Thank you! Your review has been published."}
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#6b5349]">
                {locale === "bn" ? "আইটেম বেছে নিন" : "Select Item"}
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {locale === "bn" ? p.nameBn : p.nameEn} (৳{p.priceBdt})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6b5349]">
                {locale === "bn" ? "রেটিং দিন:" : "Your Rating:"}
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-0.5"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= rating
                          ? "fill-amber-400 text-amber-500"
                          : "text-stone-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <input
              required
              type="text"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder={locale === "bn" ? "আপনার নাম" : "Your Name"}
              className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
            />

            <textarea
              required
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                locale === "bn"
                  ? "কেক বা স্ন্যাকসের স্বাদ কেমন লেগেছে লিখুন..."
                  : "Share how you liked the taste & packaging..."
              }
              className="w-full rounded-xl border border-[#f1e4d8] bg-white px-3 py-2 text-xs outline-none focus:border-[#9f1239]"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#9f1239] py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#be123c] disabled:opacity-60"
            >
              {submitting
                ? "..."
                : locale === "bn"
                ? "রিভিউ জমা দিন"
                : "Submit Review"}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
