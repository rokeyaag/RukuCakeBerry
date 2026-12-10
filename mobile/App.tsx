import React, { useEffect, useMemo, useRef, useState } from "react";
import { StatusBar } from "expo-status-bar";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  API_BASE_URL,
  askCakeBerryAgent,
  fetchProductReviews,
  fetchProducts,
  placeCodOrder,
  submitProductReview,
  trackOrders,
} from "./src/api";
import type { ProductReviewItem } from "./src/api";
import type {
  AgentOrderDraft,
  AgentResponse,
  CategorySlug,
  Locale,
  Order,
  Product,
} from "./src/types";

type TabName = "menu" | "cart" | "agent" | "track";

const CATEGORY_TITLES: Record<CategorySlug | "all", { bn: string; en: string }> = {
  all: { bn: "সব (31)", en: "All (31)" },
  "winter-cakes": { bn: "শীতের কেক", en: "Winter Cakes" },
  "signature-cakes": { bn: "সিগনেচার কেক", en: "Signature" },
  pastry: { bn: "পেস্ট্রি", en: "Pastry" },
  "singara-somocha": { bn: "সিঙ্গারা-সমুচা", en: "Singara & Somocha" },
  "food-processing": { bn: "ফুড প্রসেসিং", en: "Food Processing" },
};

export default function App() {
  const [locale, setLocale] = useState<Locale>("bn");
  const [tab, setTab] = useState<TabName>("menu");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [category, setCategory] = useState<CategorySlug | "all">("all");
  const [search, setSearch] = useState("");

  const [cart, setCart] = useState<Array<{ product: Product; quantity: number }>>([]);
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("Dhaka");
  const [address, setAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const [agentQuery, setAgentQuery] = useState("");
  const [agentReplies, setAgentReplies] = useState<
    Array<{
      id: string;
      role: "user" | "assistant";
      text: string;
      response?: AgentResponse;
    }>
  >([]);
  const [agentLoading, setAgentLoading] = useState(false);
  const [pendingOrderDraft, setPendingOrderDraft] =
    useState<AgentOrderDraft | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftPhone, setDraftPhone] = useState("");
  const [draftArea, setDraftArea] = useState("Dhaka");
  const [draftAddress, setDraftAddress] = useState("");

  const [trackQuery, setTrackQuery] = useState("");
  const [tracked, setTracked] = useState<Order[]>([]);
  const [reviewModalProduct, setReviewModalProduct] = useState<Product | null>(null);
  const [reviewsList, setReviewsList] = useState<ProductReviewItem[]>([]);
  const [revName, setRevName] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");
  const [revSubmitting, setRevSubmitting] = useState(false);
  const brandPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(brandPulse, {
          toValue: 1.05,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(brandPulse, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [brandPulse]);

  useEffect(() => {
    fetchProducts()
      .then((list) => {
        setProducts(list);
        setErrorMsg(null);
      })
      .catch(() => {
        setErrorMsg(
          `Start RukuCakeBerry web backend (cd web && npm run dev) so mobile can connect to ${API_BASE_URL}`
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (q) {
        const hay = `${p.nameBn} ${p.nameEn} ${p.descriptionEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, category, search]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.priceBdt * item.quantity, 0),
    [cart]
  );
  const deliveryFee = subtotal === 0 || subtotal >= 1200 ? 0 : 60;
  const total = subtotal + deliveryFee;

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + 1) }
            : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  async function submitCodOrder() {
    if (!customerName.trim() || !phone.trim() || !address.trim() || cart.length === 0) {
      return;
    }
    setSubmitting(true);
    try {
      const order = await placeCodOrder({
        customerName,
        phone,
        area,
        address,
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
      });
      setConfirmedOrder(order);
      setCart([]);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Order failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function sendAgentPrompt(
    customText?: string,
    overrideDraft?: AgentOrderDraft | null
  ) {
    const query = (customText ?? agentQuery).trim();
    if (!query || agentLoading) return;

    const history = agentReplies
      .slice(-8)
      .map((r) => ({ role: r.role, text: r.text }));

    setAgentReplies((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: "user", text: query },
    ]);
    if (!customText) setAgentQuery("");
    setAgentLoading(true);
    try {
      const res = await askCakeBerryAgent(query, {
        history,
        pendingOrderDraft:
          overrideDraft !== undefined ? overrideDraft : pendingOrderDraft,
      });

      if (res.placedOrder) {
        setPendingOrderDraft(null);
        setConfirmedOrder(res.placedOrder);
        setTrackQuery(res.placedOrder.orderCode);
        setDraftName("");
        setDraftPhone("");
        setDraftAddress("");
        fetchProducts().then(setProducts).catch(() => {});
      } else if (res.orderDraft) {
        setPendingOrderDraft(res.orderDraft);
        if (res.orderDraft.customerName) setDraftName(res.orderDraft.customerName);
        if (res.orderDraft.phone) setDraftPhone(res.orderDraft.phone);
        if (res.orderDraft.area) setDraftArea(res.orderDraft.area);
        if (res.orderDraft.address) setDraftAddress(res.orderDraft.address);
      }

      setAgentReplies((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: locale === "bn" ? res.replyBn : res.replyEn,
          response: res,
        },
      ]);
    } catch {
      setAgentReplies((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: "assistant",
          text:
            locale === "bn"
              ? "সংযোগ পাওয়া যাচ্ছে না — ব্যাকএন্ড সার্ভার চালু আছে কিনা দেখুন।"
              : "Could not reach RukuCakeBerry Multi-Agent backend.",
        },
      ]);
    } finally {
      setAgentLoading(false);
    }
  }

  function submitMobileAgentDraft() {
    if (!pendingOrderDraft) return;
    if (!draftName.trim() || !draftPhone.trim() || !draftArea.trim() || !draftAddress.trim()) {
      return;
    }
    const completed: AgentOrderDraft = {
      ...pendingOrderDraft,
      customerName: draftName.trim(),
      phone: draftPhone.trim(),
      area: draftArea.trim(),
      address: draftAddress.trim(),
      missingFields: [],
    };
    const msg =
      locale === "bn"
        ? `নাম: ${completed.customerName}, ফোন: ${completed.phone}, এলাকা: ${completed.area}, ঠিকানা: ${completed.address} — অর্ডার কনফার্ম করুন`
        : `Name: ${completed.customerName}, Phone: ${completed.phone}, Area: ${completed.area}, Address: ${completed.address} — confirm order`;
    sendAgentPrompt(msg, completed);
  }

  async function runTrack() {
    if (!trackQuery.trim()) return;
    const found = await trackOrders(trackQuery.trim());
    setTracked(found);
  }

  async function openReviewModal(prod: Product) {
    setReviewModalProduct(prod);
    const list = await fetchProductReviews(prod.id);
    setReviewsList(list);
  }

  async function sendMobileReview() {
    if (!reviewModalProduct || !revName.trim() || !revComment.trim() || revSubmitting) {
      return;
    }
    setRevSubmitting(true);
    try {
      const res = await submitProductReview({
        productId: reviewModalProduct.id,
        reviewerName: revName.trim(),
        rating: revRating,
        comment: revComment.trim(),
      });
      setReviewsList((prev) => [res.review, ...prev]);
      setReviewModalProduct(res.product);
      setProducts((prev) =>
        prev.map((p) => (p.id === res.product.id ? res.product : p))
      );
      setRevName("");
      setRevComment("");
      setRevRating(5);
    } finally {
      setRevSubmitting(false);
    }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image
            source={require("./assets/icon.jpg")}
            style={styles.logoImg}
          />
          <View style={{ flex: 1, flexShrink: 1 }}>
            <Animated.Text
              numberOfLines={1}
              style={[styles.brand, { transform: [{ scale: brandPulse }] }]}
            >
              RukuCakeBerry
            </Animated.Text>
            <Text numberOfLines={2} style={styles.slogan}>
              {locale === "bn"
                ? "প্রতিটি কামড়ে মিষ্টি ভালোবাসা • রোকেয়া বেগম"
                : "Protiti kamore misty valobasa • Rokeya Begum"}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={() => setLocale(locale === "bn" ? "en" : "bn")}
          style={styles.langPill}
        >
          <Text style={styles.langText}>{locale === "bn" ? "EN" : "বাংলা"}</Text>
        </Pressable>
      </View>

      {errorMsg && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{errorMsg}</Text>
        </View>
      )}

      {/* Body */}
      <View style={styles.body}>
        {tab === "menu" && (
          <>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={
                locale === "bn"
                  ? "শীতের কেক, পেস্ট্রি, সিঙ্গারা খুঁজুন..."
                  : "Search winter cake, pastry, singara..."
              }
              style={styles.input}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.catRow}
            >
              {(Object.keys(CATEGORY_TITLES) as Array<CategorySlug | "all">).map(
                (cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[
                      styles.catChip,
                      category === cat && styles.catChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        category === cat && styles.catChipTextActive,
                      ]}
                    >
                      {CATEGORY_TITLES[cat][locale]}
                    </Text>
                  </Pressable>
                )
              )}
            </ScrollView>

            {loading ? (
              <ActivityIndicator size="large" color="#9f1239" style={{ marginTop: 32 }} />
            ) : (
              <FlatList
                data={filtered}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{ paddingBottom: 24 }}
                renderItem={({ item }) => (
                  <View style={styles.card}>
                    <Image
                      source={{
                        uri: `${API_BASE_URL}${item.imageUrl ?? `/products/${item.id}.jpg`}?v=2`,
                      }}
                      resizeMode="contain"
                      style={styles.productThumb}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>
                        {locale === "bn" ? item.nameBn : item.nameEn}
                      </Text>
                      <Text style={styles.cardDesc} numberOfLines={2}>
                        {locale === "bn" ? item.descriptionBn : item.descriptionEn}
                      </Text>
                      <Pressable onPress={() => openReviewModal(item)}>
                        <Text style={{ fontSize: 11, color: "#b45309", fontWeight: "700", marginTop: 3 }}>
                          ★ {(item.rating ?? 4.8).toFixed(1)} ({item.reviewCount ?? 14}) •{" "}
                          {item.soldCount ?? 48} {locale === "bn" ? "বিক্রি" : "sold"} •{" "}
                          {locale === "bn" ? "রিভিউ দিন" : "Review"}
                        </Text>
                      </Pressable>
                      <Text style={styles.cardPrice}>
                        ৳{item.priceBdt} •{" "}
                        {locale === "bn" ? item.unitLabelBn : item.unitLabelEn}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => addToCart(item)}
                      style={styles.addBtn}
                    >
                      <Text style={styles.addBtnText}>
                        + {locale === "bn" ? "যোগ" : "Add"}
                      </Text>
                    </Pressable>
                  </View>
                )}
              />
            )}
          </>
        )}

        {tab === "cart" && (
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
            {confirmedOrder && (
              <View style={styles.successBox}>
                <Text style={styles.successTitle}>
                  {locale === "bn" ? "অর্ডার নিশ্চিত হয়েছে!" : "Order Confirmed!"}
                </Text>
                <Text>
                  {confirmedOrder.orderCode} • ৳{confirmedOrder.totalBdt} (COD)
                </Text>
              </View>
            )}

            {cart.map((c) => (
              <View key={c.product.id} style={styles.card}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    {locale === "bn" ? c.product.nameBn : c.product.nameEn}
                  </Text>
                  <Text style={styles.cardPrice}>
                    ৳{c.product.priceBdt} × {c.quantity}
                  </Text>
                </View>
              </View>
            ))}

            <View style={styles.summaryBox}>
              <Text style={styles.summaryText}>
                Subtotal: ৳{subtotal} | Delivery: ৳{deliveryFee}
              </Text>
              <Text style={styles.summaryTotal}>Total (COD): ৳{total}</Text>
            </View>

            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              placeholder={locale === "bn" ? "আপনার নাম" : "Full Name"}
              style={styles.input}
            />
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="017xxxxxxxx"
              keyboardType="phone-pad"
              style={styles.input}
            />
            <TextInput
              value={area}
              onChangeText={setArea}
              placeholder={locale === "bn" ? "এলাকা" : "Area"}
              style={styles.input}
            />
            <TextInput
              value={address}
              onChangeText={setAddress}
              placeholder={locale === "bn" ? "সম্পূর্ণ ঠিকানা" : "Address"}
              style={styles.input}
            />

            <Pressable
              onPress={submitCodOrder}
              disabled={submitting || cart.length === 0}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>
                {locale === "bn"
                  ? "ক্যাশ অন ডেলিভারিতে অর্ডার করুন"
                  : "Confirm Cash on Delivery Order"}
              </Text>
            </Pressable>
          </ScrollView>
        )}

        {tab === "agent" && (
          <View style={{ flex: 1 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ maxHeight: 40, marginBottom: 8 }}
            >
              {(locale === "bn"
                ? [
                    "শীতের কেক কি কি আছে?",
                    "2 pound chocolate cake koto?",
                    "১টা খেজুর গুড়ের কেক অর্ডার করো",
                  ]
                : [
                    "Show winter cakes",
                    "2 pound chocolate cake quote",
                    "Order 1 Khejur Gur Cake",
                  ]
              ).map((chip) => (
                <Pressable
                  key={chip}
                  onPress={() => sendAgentPrompt(chip)}
                  style={styles.catChip}
                >
                  <Text style={styles.catChipText}>{chip}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }}>
              {agentReplies.length === 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardDesc}>
                    {locale === "bn"
                      ? "RukuCakeBerry Multi-Agent AI (Supervisor + Menu/Cake + Order & Checkout) প্রস্তুত! নিচে লিখুন অথবা উপরের বাটনে ট্যাপ করুন।"
                      : "RukuCakeBerry Multi-Agent AI (Supervisor + Menu/Cake + Order & Checkout) is ready!"}
                  </Text>
                </View>
              )}

              {agentReplies.map((r, idx) => (
                <View
                  key={r.id}
                  style={[
                    styles.card,
                    {
                      flexDirection: "column",
                      alignItems: "stretch",
                      backgroundColor: r.role === "user" ? "#9f1239" : "#ffffff",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.cardDesc,
                      { color: r.role === "user" ? "#ffffff" : "#2d1810", marginTop: 0 },
                    ]}
                  >
                    {r.text}
                  </Text>

                  {r.response?.agentsInvolved && r.response.agentsInvolved.length > 0 && (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                      {r.response.agentsInvolved.map((ag, agIdx) => (
                        <View
                          key={`${ag.agent}-${agIdx}`}
                          style={{
                            backgroundColor: "#fff1f2",
                            borderColor: "#fecdd3",
                            borderWidth: 1,
                            borderRadius: 999,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: "700", color: "#9f1239" }}>
                            {locale === "bn" ? ag.roleBn : ag.roleEn}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {r.response?.placedOrder && (
                    <View style={[styles.successBox, { marginTop: 8, marginBottom: 0 }]}>
                      <Text style={styles.successTitle}>
                        {r.response.placedOrder.orderCode} • ৳
                        {r.response.placedOrder.totalBdt} (COD)
                      </Text>
                    </View>
                  )}

                  {r.response?.trackedOrder && (
                    <View style={[styles.summaryBox, { marginTop: 8, marginBottom: 0 }]}>
                      <Text style={styles.cardTitle}>
                        {r.response.trackedOrder.orderCode} —{" "}
                        {r.response.trackedOrder.status}
                      </Text>
                      <Text style={styles.cardDesc}>
                        {r.response.trackedOrder.area} • ৳
                        {r.response.trackedOrder.totalBdt} (COD)
                      </Text>
                    </View>
                  )}

                  {r.response?.orderDraft &&
                    pendingOrderDraft &&
                    idx === agentReplies.length - 1 && (
                      <View style={{ marginTop: 10, gap: 6 }}>
                        <Text style={styles.cardTitle}>
                          {locale === "bn"
                            ? "চ্যাট COD অর্ডার কনফার্মেশন"
                            : "Quick Chat COD Checkout"}
                        </Text>
                        <TextInput
                          value={draftName}
                          onChangeText={setDraftName}
                          placeholder={locale === "bn" ? "আপনার নাম *" : "Full Name *"}
                          style={styles.input}
                        />
                        <TextInput
                          value={draftPhone}
                          onChangeText={setDraftPhone}
                          keyboardType="phone-pad"
                          placeholder={locale === "bn" ? "মোবাইল নম্বর (01...) *" : "Phone *"}
                          style={styles.input}
                        />
                        <TextInput
                          value={draftArea}
                          onChangeText={setDraftArea}
                          placeholder={locale === "bn" ? "এলাকা *" : "Area *"}
                          style={styles.input}
                        />
                        <TextInput
                          value={draftAddress}
                          onChangeText={setDraftAddress}
                          placeholder={locale === "bn" ? "পূর্ণ ঠিকানা *" : "Full Address *"}
                          style={styles.input}
                        />
                        <Pressable
                          onPress={submitMobileAgentDraft}
                          disabled={agentLoading}
                          style={styles.primaryBtn}
                        >
                          <Text style={styles.primaryBtnText}>
                            {locale === "bn"
                              ? "অর্ডার কনফার্ম করুন (COD)"
                              : "Confirm COD Order"}
                          </Text>
                        </Pressable>
                      </View>
                    )}

                  {r.response?.suggestedProducts?.slice(0, 3).map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => addToCart(p)}
                      style={{ marginTop: 6 }}
                    >
                      <Text style={styles.cardPrice}>
                        + {locale === "bn" ? p.nameBn : p.nameEn} (৳{p.priceBdt})
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ))}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={agentQuery}
                onChangeText={setAgentQuery}
                placeholder={
                  locale === "bn"
                    ? "কেক, কম্বো বা সরাসরি অর্ডার লিখুন..."
                    : "Ask RukuCakeBerry AI or order..."
                }
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
              />
              <Pressable onPress={() => sendAgentPrompt()} style={styles.addBtn}>
                <Text style={styles.addBtnText}>
                  {locale === "bn" ? "পাঠান" : "Ask"}
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {tab === "track" && (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 24 }}>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
              <TextInput
                value={trackQuery}
                onChangeText={setTrackQuery}
                placeholder="CB-1001 or 017..."
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
              />
              <Pressable onPress={runTrack} style={styles.addBtn}>
                <Text style={styles.addBtnText}>
                  {locale === "bn" ? "খুঁজুন" : "Track"}
                </Text>
              </Pressable>
            </View>
            {tracked.map((o) => {
              const steps = [
                { key: "pending", bn: "অর্ডার গ্রহণ", en: "Placed" },
                { key: "confirmed", bn: "নিশ্চিত", en: "Confirmed" },
                { key: "preparing", bn: "তৈরি হচ্ছে", en: "Preparing" },
                { key: "out_for_delivery", bn: "পথে আছে", en: "On Way" },
                { key: "delivered", bn: "সম্পন্ন", en: "Delivered" },
              ];
              const activeIdx = steps.findIndex((s) => s.key === o.status);
              return (
                <View key={o.id} style={[styles.card, { flexDirection: "column", alignItems: "stretch" }]}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={styles.cardTitle}>
                      {o.orderCode} • {o.customerName}
                    </Text>
                    <Text style={styles.cardPrice}>
                      ৳{o.totalBdt} ({o.paymentMethod})
                    </Text>
                  </View>
                  <Text style={styles.cardDesc}>
                    {o.area}{o.address ? ` — ${o.address}` : ""} • {o.phone}
                  </Text>

                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#f1e4d8" }}>
                    {steps.map((st, idx) => {
                      const done = idx <= activeIdx && o.status !== "cancelled";
                      return (
                        <View key={st.key} style={{ alignItems: "center", flex: 1 }}>
                          <View
                            style={{
                              width: 12,
                              height: 12,
                              borderRadius: 6,
                              backgroundColor: done ? "#9f1239" : "#e7d3c1",
                              marginBottom: 4,
                            }}
                          />
                          <Text style={{ fontSize: 9, fontWeight: done ? "700" : "500", color: done ? "#9f1239" : "#6b5349" }}>
                            {locale === "bn" ? st.bn : st.en}
                          </Text>
                        </View>
                      );
                    })}
                  </View>

                  {o.items && o.items.length > 0 && (
                    <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#f1e4d8" }}>
                      {o.items.map((it, i) => (
                        <Text key={`${it.productId}-${i}`} style={styles.cardDesc}>
                          • {it.quantity}× {locale === "bn" ? it.nameBn : it.nameEn} — ৳{it.lineTotalBdt}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Bottom Tabs */}
      <View style={styles.tabBar}>
        {(
          [
            ["menu", locale === "bn" ? "মেনু" : "Menu"],
            ["cart", `${locale === "bn" ? "কার্ট" : "Cart"} (${cart.length})`],
            ["agent", "AI"],
            ["track", locale === "bn" ? "ট্র্যাক" : "Track"],
          ] as Array<[TabName, string]>
        ).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            style={styles.tabBtn}
          >
            <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Mobile Review Modal */}
      <Modal
        visible={Boolean(reviewModalProduct)}
        animationType="slide"
        transparent
        onRequestClose={() => setReviewModalProduct(null)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: "#fffbf5", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, maxHeight: "82%" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <Text style={styles.cardTitle}>
                {reviewModalProduct
                  ? locale === "bn"
                    ? reviewModalProduct.nameBn
                    : reviewModalProduct.nameEn
                  : ""}
              </Text>
              <Pressable onPress={() => setReviewModalProduct(null)}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#9f1239" }}>✕</Text>
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 180, marginBottom: 12 }}>
              {reviewsList.length === 0 ? (
                <Text style={styles.cardDesc}>
                  {locale === "bn" ? "এখনো রিভিউ নেই — প্রথম রিভিউ দিন!" : "No reviews yet — be the first!"}
                </Text>
              ) : (
                reviewsList.map((r) => (
                  <View key={r.id} style={[styles.card, { flexDirection: "column", alignItems: "stretch", padding: 10 }]}>
                    <Text style={styles.cardTitle}>
                      {r.reviewerName} • {"★".repeat(r.rating)}
                    </Text>
                    <Text style={styles.cardDesc}>{r.comment}</Text>
                  </View>
                ))
              )}
            </ScrollView>

            <View style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
              {[1, 2, 3, 4, 5].map((st) => (
                <Pressable key={st} onPress={() => setRevRating(st)}>
                  <Text style={{ fontSize: 22, color: st <= revRating ? "#d97706" : "#d6c2b4" }}>
                    ★
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={revName}
              onChangeText={setRevName}
              placeholder={locale === "bn" ? "আপনার নাম" : "Your Name"}
              style={styles.input}
            />
            <TextInput
              value={revComment}
              onChangeText={setRevComment}
              placeholder={locale === "bn" ? "রিভিউ লিখুন..." : "Write a review..."}
              style={styles.input}
            />
            <Pressable
              onPress={sendMobileReview}
              disabled={revSubmitting}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>
                {locale === "bn" ? "রিভিউ জমা দিন" : "Submit Review"}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fffbf5" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#f1e4d8",
  },
  brandRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, marginRight: 8 },
  logoImg: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  brand: { fontSize: 21, fontWeight: "700", color: "#9f1239" },
  slogan: { fontSize: 10, color: "#6b5349" },
  langPill: {
    backgroundColor: "#9f1239",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  langText: { color: "#ffffff", fontWeight: "700", fontSize: 12 },
  banner: { backgroundColor: "#fef3c7", padding: 10 },
  bannerText: { fontSize: 12, color: "#78350f" },
  body: { flex: 1, padding: 14 },
  input: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#f1e4d8",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    fontSize: 14,
  },
  catRow: { maxHeight: 42, marginBottom: 10 },
  catChip: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#f1e4d8",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginRight: 8,
  },
  catChipActive: { backgroundColor: "#9f1239", borderColor: "#9f1239" },
  catChipText: { fontSize: 12, fontWeight: "600", color: "#2d1810" },
  catChipTextActive: { color: "#ffffff" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#f1e4d8",
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
  },
  productThumb: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: "#fffbf5",
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#2d1810" },
  cardDesc: { fontSize: 12, color: "#6b5349", marginTop: 2 },
  cardPrice: { fontSize: 13, fontWeight: "700", color: "#9f1239", marginTop: 4 },
  addBtn: {
    backgroundColor: "#9f1239",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: "center",
  },
  addBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 12 },
  summaryBox: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#f1e4d8",
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  summaryText: { fontSize: 12, color: "#6b5349" },
  summaryTotal: { fontSize: 16, fontWeight: "700", color: "#9f1239", marginTop: 4 },
  primaryBtn: {
    backgroundColor: "#9f1239",
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 14 },
  successBox: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#6ee7b7",
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  successTitle: { fontWeight: "700", color: "#065f46" },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#f1e4d8",
    backgroundColor: "#ffffff",
    paddingVertical: 10,
  },
  tabBtn: { flex: 1, alignItems: "center" },
  tabText: { fontSize: 12, fontWeight: "600", color: "#6b5349" },
  tabTextActive: { color: "#9f1239", fontWeight: "700" },
});
