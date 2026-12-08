"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ShoppingBag, Snowflake, Sparkles } from "lucide-react";
import type { CategorySlug, Locale, Product } from "@/lib/types";

interface CarouselSlide {
  productId: string;
  wideImageUrl: string;
  tagBn: string;
  tagEn: string;
  headlineBn: string;
  headlineEn: string;
  subBn: string;
  subEn: string;
  gradient: string;
}

const SLIDE_CONFIGS: CarouselSlide[] = [
  {
    productId: "cb-01",
    wideImageUrl: "/carousel/cb-01-wide.jpg",
    tagBn: "❄️ শীতের বেস্টসেলার",
    tagEn: "❄️ Winter Bestseller",
    headlineBn: "চকলেট ড্রিপ রোজেট উইন্টার কেক",
    headlineEn: "Chocolate Drip Rosette Winter Cake",
    subBn: "রোকেয়া বেগমের হাতে তৈরি রিচ ডার্ক চকলেট গানাশ ও বাটারক্রিম কেক",
    subEn: "Handcrafted by Rokeya Begum with glossy dark chocolate ganache & buttercream",
    gradient: "from-[#fff3eb] via-[#fffbf5] to-[#fde8ec]",
  },
  {
    productId: "cb-02",
    wideImageUrl: "/carousel/cb-02-wide.jpg",
    tagBn: "✨ প্রিমিয়াম চকলেট",
    tagEn: "✨ Premium Chocolate",
    headlineBn: "ডার্ক চকলেট ও গোল্ডেন পার্ল কেক",
    headlineEn: "Dark Chocolate & Golden Pearl Cake",
    subBn: "সিল্কি ডার্ক চকলেট গ্লেজ ও গোল্ডেন সুগার পার্লে সাজানো কেক",
    subEn: "Velvety dark chocolate mirror glaze with chocolate rosettes and golden pearls",
    gradient: "from-[#fef3c7] via-[#fffbf5] to-[#fde8ec]",
  },
  {
    productId: "cb-03",
    wideImageUrl: "/carousel/cb-03-wide.jpg",
    tagBn: "🤍 ভ্যানিলা স্পেশাল",
    tagEn: "🤍 Vanilla Special",
    headlineBn: "ভ্যানিলা ক্রিম ও গোল্ড পার্ল উইন্টার কেক",
    headlineEn: "Vanilla Cream & Gold Pearl Winter Cake",
    subBn: "নরম ভ্যানিলা স্পঞ্জ সাথে সিল্কি হোয়াইট হুইপড ক্রিম ও গোল্ড পার্ল",
    subEn: "Airy vanilla sponge layered in snowy whipped cream swirls with golden pearls",
    gradient: "from-[#fffbeb] via-[#fffbf5] to-[#f1f5f9]",
  },
  {
    productId: "cb-04",
    wideImageUrl: "/carousel/cb-04-wide.jpg",
    tagBn: "🍊 শীতের অরেঞ্জ রোজেট",
    tagEn: "🍊 Winter Citrus Rosette",
    headlineBn: "শীতের কমলা ও ম্যাঙ্গো রোজেট কেক",
    headlineEn: "Winter Orange & Cream Rosette Cake",
    subBn: "তাজা কমলা ফ্লেভার ও হোয়াইট ক্রিম রোজেটের অপূর্ব সমন্বয়",
    subEn: "Zesty citrus-orange cream rosettes paired with classic white buttercream",
    gradient: "from-[#ffedd5] via-[#fffbf5] to-[#fef3c7]",
  },
  {
    productId: "cb-05",
    wideImageUrl: "/carousel/cb-05-wide.jpg",
    tagBn: "🍓 স্ট্রবেরি স্প্রিংকল",
    tagEn: "🍓 Strawberry Sprinkle",
    headlineBn: "স্ট্রবেরি রোজেট ও স্প্রিংকল কেক",
    headlineEn: "Strawberry Pink Rosette Sprinkle Cake",
    subBn: "গোলাপি স্ট্রবেরি ক্রিম ও রঙিন স্প্রিংকলে সাজানো উৎসবের কেক",
    subEn: "Soft sponge frosted in strawberry-pink rosettes with colorful sprinkles",
    gradient: "from-[#fce7f3] via-[#fffbf5] to-[#fff1f2]",
  },
  {
    productId: "cb-06",
    wideImageUrl: "/carousel/cb-06-wide.jpg",
    tagBn: "🍯 খেজুর গুড় ও মোকা",
    tagEn: "🍯 Khejur Gur & Mocha",
    headlineBn: "খেজুর গুড় ও ক্যারামেল মোকা কেক",
    headlineEn: "Khejur Gur & Caramel Mocha Cake",
    subBn: "খাঁটি শীতের খেজুর গুড় ও ক্যারামেল মোকা ক্রিমে তৈরি স্পেশাল কেক",
    subEn: "Fragrant winter Khejur Gur & caramel mocha sponge finished with golden swirls",
    gradient: "from-[#fef3c7] via-[#fffbf5] to-[#ffedd5]",
  },
  {
    productId: "cb-29",
    wideImageUrl: "/carousel/cb-29-wide.jpg",
    tagBn: "☕ চায়ের আড্ডার সেরা",
    tagEn: "☕ Tea-Time Favorite",
    headlineBn: "বাটার পাউন্ড কেক স্লাইস (৮ পিস)",
    headlineEn: "Pound Cake Slices (8 pcs)",
    subBn: "খাঁটি বাটার ও ডিম দিয়ে বেক করা নরম গোল্ডেন পাউন্ড কেক স্লাইস",
    subEn: "Soft golden homemade butter pound cake slices for family tea time",
    gradient: "from-[#fffbeb] via-[#fffbf5] to-[#fce7f3]",
  },
  {
    productId: "cb-30",
    wideImageUrl: "/carousel/cb-30-wide.jpg",
    tagBn: "✨ ঐতিহ্যবাহী শীতের পিঠা",
    tagEn: "✨ Traditional Winter Pitha",
    headlineBn: "মচমচে লবঙ্গ লতিকা (৬ পিস)",
    headlineEn: "Lobongo Lotika (6 pcs)",
    subBn: "ক্ষীর ও নারকেলের পুর ভরা খাস্তা শীতের লবঙ্গ লতিকা",
    subEn: "Crispy Bengali winter pastry parcels stuffed with coconut-khoya filling",
    gradient: "from-[#fef3c7] via-[#fffbf5] to-[#ffedd5]",
  },
  {
    productId: "cb-31",
    wideImageUrl: "/carousel/cb-31-wide.jpg",
    tagBn: "🍩 ফ্রেশ বেকারি ডোনাট",
    tagEn: "🍩 Fresh Bakery Donuts",
    headlineBn: "হোমমেড গোল্ডেন ডোনাট (৪ পিস)",
    headlineEn: "Homemade Golden Donuts (4 pcs)",
    subBn: "তুলতুলে নরম ঘরোয়া সোনালি ডোনাট — ক্যাশ অন ডেলিভারিতে",
    subEn: "Soft, fluffy golden homemade donuts fried fresh to order",
    gradient: "from-[#fce7f3] via-[#fffbf5] to-[#fef3c7]",
  },
];

export function HeroCarousel({
  locale,
  products,
  onAddProduct,
  onSelectCategory,
}: {
  locale: Locale;
  products: Product[];
  onAddProduct: (product: Product) => void;
  onSelectCategory: (cat: CategorySlug) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  const slides = SLIDE_CONFIGS.map((cfg) => ({
    ...cfg,
    product: products.find((p) => p.id === cfg.productId),
  })).filter((s): s is CarouselSlide & { product: Product } => Boolean(s.product));

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;

  const current = slides[activeIndex % slides.length];

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }

  return (
    <section
      aria-label="Featured RukuCakeBerry Carousel"
      className="border-b border-[#f1e4d8] bg-[#fffbf5]"
    >
      <div className="mx-auto max-w-7xl px-3 sm:px-4 py-2">
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#2d1810]/15 bg-[#2d1810] px-3.5 py-3 sm:px-6 sm:py-4 shadow-xl">
          {/* 100% Full-Card Blurred Photo Backdrop + Color-Matched Scrim */}
          <img
            key={`card-bg-${current.product.id}`}
            src={current.wideImageUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-2xl brightness-90 transition duration-500"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b md:bg-gradient-to-r from-[#2d1810]/90 via-[#5a1426]/75 to-[#2d1810]/25" />

          <div className="relative z-10 grid grid-cols-1 items-center gap-3 sm:gap-4 md:grid-cols-2 md:gap-6">
            {/* Left 50%: Color-Matched Crisp Text, Actions & Controls */}
            <div className="order-2 md:order-1 min-w-0 flex flex-col justify-between space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-3 py-0.5 text-[11px] font-bold text-[#2d1810] shadow-xs">
                  <Sparkles className="h-3 w-3" />
                  {locale === "bn" ? current.tagBn : current.tagEn}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                  <Snowflake className="h-3 w-3 text-amber-300" />
                  ৳{current.product.priceBdt}
                </span>
              </div>

              <div>
                <h2 className="text-lg sm:text-2xl font-bold text-white leading-tight drop-shadow-xs">
                  {locale === "bn" ? current.headlineBn : current.headlineEn}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-rose-100/90 line-clamp-2">
                  {locale === "bn" ? current.subBn : current.subEn}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAddProduct(current.product)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-bold text-[#2d1810] shadow-sm transition hover:bg-white"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {locale === "bn" ? "অর্ডার করুন" : "Order Now"}
                </button>
                <a
                  href="#menu"
                  onClick={() => onSelectCategory(current.product.category)}
                  className="rounded-xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
                >
                  {locale === "bn" ? "সব আইটেম দেখুন" : "Browse Category"}
                </a>
              </div>

              {/* Compact Thumbnails + Dots + Arrows inline on Left */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pb-0.5">
                  {slides.map((slide, idx) => (
                    <button
                      key={slide.product.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      title={locale === "bn" ? slide.headlineBn : slide.headlineEn}
                      className={`h-8 w-8 shrink-0 overflow-hidden rounded-lg border-2 bg-white/90 transition ${
                        idx === activeIndex
                          ? "border-amber-300 scale-105 shadow-md"
                          : "border-white/30 opacity-75 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={`${slide.product.imageUrl ?? `/products/${slide.product.id}.jpg`}?v=2`}
                        alt={slide.product.nameEn}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  ))}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="hidden sm:flex items-center gap-1">
                    {slides.map((slide, idx) => (
                      <button
                        key={`dot-${slide.product.id}`}
                        type="button"
                        aria-label={`Slide ${idx + 1}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === activeIndex
                            ? "w-4 bg-amber-300"
                            : "w-1.5 bg-white/40 hover:bg-white/70"
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={goPrev}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white hover:bg-white/30"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={goNext}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white hover:bg-white/30"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right 50%: Full Uncropped Picture Floating Over Seamless Blurred Card */}
            <div className="order-1 md:order-2 relative flex h-36 w-full items-center justify-center sm:h-48 md:h-52">
              <img
                key={current.product.id}
                src={`${current.product.imageUrl ?? `/products/${current.product.id}.jpg`}?v=2`}
                alt={locale === "bn" ? current.product.nameBn : current.product.nameEn}
                className="h-full w-auto max-w-full rounded-2xl object-contain shadow-2xl ring-1 ring-white/20 transition duration-500"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
