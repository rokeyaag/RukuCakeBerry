import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { runCakeBerryAgent, runOwnerCopilotAgent } from "../agent";
import {
  createOwnerSessionToken,
  listOwnerUsers,
  registerOwnerUser,
  resetOwnerPassword,
  updateOwnerCredentials,
  updateTwoStepPin,
  verifyOwnerCredentials,
  verifyOwnerSessionToken,
  verifyTwoStepPin,
} from "../auth";
import {
  buildFacebookCatalogFeed,
  generateAndSaveFacebookCampaign,
  triggerOrderCreatedAutomation,
} from "../automation";
import {
  addProductReview,
  createCertificate,
  createOrder,
  createProduct,
  deleteCertificate,
  getFacebookConfig,
  getOrderByCodeOrId,
  getProductById,
  listAutomationLogs,
  listCertificates,
  listProductReviews,
  listProducts,
  resetDbForTests,
  saveFacebookConfig,
  updateOrderStatus,
} from "../db";
import { runProductFacebookAgent } from "../fb-agent";

describe("CakeBerry Backend, Agentic AI & Automation", () => {
  beforeEach(() => {
    process.env.CAKEBERRY_DB_PATH = ":memory:";
    resetDbForTests();
  });

  it("seeds all 31 products across winter cakes, pastry, singara-somocha, food processing, and Gellary specials", () => {
    const products = listProducts({ includeInactive: true });
    assert.equal(products.length, 31);

    const winterCakes = listProducts({ category: "winter-cakes" });
    const pastries = listProducts({ category: "pastry" });
    const snacks = listProducts({ category: "singara-somocha" });
    const processing = listProducts({ category: "food-processing" });

    assert.equal(winterCakes.length, 8);
    assert.equal(pastries.length, 8);
    assert.equal(snacks.length, 6);
    assert.equal(processing.length, 4);
  });

  it("creates a COD order with Facebook UTM attribution, deducts stock, and triggers automation", () => {
    const { order, lowStockProducts } = createOrder({
      customerName: "Ayesha Rahman",
      phone: "01711223344",
      address: "House 12, Road 4, Dhanmondi",
      area: "Dhanmondi",
      utmSource: "facebook",
      utmMedium: "boost",
      utmCampaign: "winter-khejur-gur-2026",
      items: [
        { productId: "cb-01", quantity: 1 },
        { productId: "cb-19", quantity: 2 },
      ],
    });

    assert.equal(order.paymentMethod, "COD");
    assert.equal(order.sourceChannel, "facebook");
    assert.equal(order.subtotalBdt, 750 + 240);
    assert.equal(order.deliveryFeeBdt, 60);
    assert.equal(order.totalBdt, 1050);

    const logs = triggerOrderCreatedAutomation(order, lowStockProducts);
    assert.ok(logs.length >= 2);
    assert.equal(listAutomationLogs().length >= 2, true);

    const updated = updateOrderStatus(order.orderCode, "preparing");
    assert.equal(updated?.status, "preparing");

    const found = getOrderByCodeOrId("01711223344");
    assert.equal(found?.orderCode, order.orderCode);
  });

  it("runs CakeBerry Agentic AI for winter cakes, custom cake quotes, and Facebook drafts", async () => {
    const winterReply = await runCakeBerryAgent("siter cake ki ki ache?");
    assert.ok(winterReply.suggestedProducts.length > 0);
    assert.ok(
      winterReply.suggestedProducts.some((p) => p.category === "winter-cakes")
    );

    const quoteReply = await runCakeBerryAgent("2 pound chocolate birthday cake koto?");
    assert.ok(quoteReply.customCakeQuote);
    assert.equal(quoteReply.customCakeQuote?.weightPound, 2);

    const fbReply = await runCakeBerryAgent("facebook boost post likhe dao");
    assert.ok(fbReply.fbPostDraft);
    assert.ok(fbReply.fbPostDraft?.utmUrl.includes("utm_source=facebook"));
  });

  it("generates Facebook boost campaigns and Meta catalog feed with 31 items", () => {
    const { campaign } = generateAndSaveFacebookCampaign({
      targetCategory: "singara-somocha",
      budgetPerDayBdt: 500,
    });
    assert.ok(campaign.ctaUrl.includes("utm_source=facebook"));

    const feed = buildFacebookCatalogFeed("http://localhost:3000");
    assert.equal(feed.totalItems, 31);
    assert.equal(feed.items.length, 31);
  });

  it("increments soldCount on order and updates rating & reviewCount on review submission", () => {
    const before = getProductById("cb-01")!;
    assert.ok(before.soldCount > 0);
    assert.ok(before.reviewCount > 0);

    createOrder({
      customerName: "Nadia Islam",
      phone: "01811223344",
      address: "Uttara Sector 7",
      area: "Uttara",
      items: [{ productId: "cb-01", quantity: 2 }],
    });
    const afterOrder = getProductById("cb-01")!;
    assert.equal(afterOrder.soldCount, before.soldCount + 2);

    const { product: afterReview } = addProductReview({
      productId: "cb-01",
      reviewerName: "Nadia",
      rating: 5,
      comment: "Super fresh chocolate drip cake!",
    });
    assert.equal(afterReview.reviewCount, before.reviewCount + 1);
    assert.equal(listProductReviews("cb-01").length, 1);
  });

  it("uploads a new product and runs Agentic AI Facebook auto-post workflow", async () => {
    const product = createProduct({
      nameBn: "পাটিসাপটা পিঠা",
      nameEn: "Patishapta Pitha",
      descriptionBn: "খাঁটি ক্ষীর ও খেজুর গুড়ের পাটিসাপটা।",
      descriptionEn: "Authentic winter Patishapta Pitha with khoya and Khejur Gur.",
      category: "winter-cakes",
      priceBdt: 260,
      unitLabelBn: "৬ পিস",
      unitLabelEn: "6 pcs",
      stock: 20,
      isWinterSpecial: true,
    });

    assert.ok(product.id.startsWith("cb-"));
    const fbResult = await runProductFacebookAgent(product, { tone: "offer" });
    assert.equal(fbResult.mode, "preview_queued");
    assert.equal(fbResult.publishedLive, false);
    assert.ok(fbResult.utmUrl.includes(`product=${product.id}`));
    assert.ok(fbResult.captionBn.includes("পাটিসাপটা পিঠা"));
    assert.equal(fbResult.toolsUsed.length, 4);

    saveFacebookConfig({
      pageId: "123456789",
      pageAccessToken: "test-token",
      publicBaseUrl: "https://www.rukucakeberry.com",
    });
    const cfg = getFacebookConfig();
    assert.equal(cfg.configured, true);
    assert.equal(cfg.pageId, "123456789");
    assert.equal(cfg.publicBaseUrl, "https://www.rukucakeberry.com");

    const cert = createCertificate({
      titleBn: "ফুড সেফটি ও হাইজিন প্রশিক্ষণ সনদ",
      titleEn: "Food Safety & Hygiene Certificate",
      issuerBn: "বিসিক বাংলাদেশ",
      issuerEn: "BSCIC Bangladesh",
      certificateNo: "BSCIC-2026-01",
      issuedDate: "2026",
      category: "food-safety",
    });
    assert.equal(listCertificates().length, 1);
    assert.equal(listCertificates()[0].certificateNo, "BSCIC-2026-01");
    assert.equal(deleteCertificate(cert.id), true);
    assert.equal(listCertificates().length, 0);
  });

  it("authenticates owner sessions, verifies signed tokens, and supports password rotation", () => {
    const bad = verifyOwnerCredentials({
      username: "rokeya",
      password: "wrong-password",
      clientKey: "test-bad",
    });
    assert.equal(bad.ok, false);
    if (!bad.ok) {
      assert.equal(bad.status, 401);
    }

    const good = verifyOwnerCredentials({
      username: "rokeya",
      password: "RukuAdmin@2026",
      clientKey: "test-good",
    });
    assert.equal(good.ok, true);

    const token = createOwnerSessionToken("rokeya");
    const validSession = verifyOwnerSessionToken(token);
    assert.ok(validSession);
    assert.equal(validSession.username, "rokeya");
    assert.equal(verifyOwnerSessionToken(`${token}tamper`), null);

    const rotated = updateOwnerCredentials({
      currentPassword: "RukuAdmin@2026",
      newUsername: "ruku-owner",
      newPassword: "NewStrongPassword!99",
    });
    assert.equal(rotated.ok, true);

    const oldReject = verifyOwnerCredentials({
      username: "ruku-owner",
      password: "RukuAdmin@2026",
      clientKey: "test-rotate-old",
    });
    assert.equal(oldReject.ok, false);

    const newAccept = verifyOwnerCredentials({
      username: "ruku-owner",
      password: "NewStrongPassword!99",
      clientKey: "test-rotate-new",
    });
    assert.equal(newAccept.ok, true);
  });

  it("supports direct registration, 8-digit 2-step verification, and recovery reset", () => {
    const shortPin = registerOwnerUser({
      fullName: "Nusrat Manager",
      username: "nusrat",
      contact: "01711223344",
      password: "ManagerPass!2026",
      pin: "123456",
      clientKey: "reg-short-pin",
    });
    assert.equal(shortPin.ok, false);

    const reg = registerOwnerUser({
      fullName: "Nusrat Manager",
      username: "nusrat",
      contact: "01711223344",
      password: "ManagerPass!2026",
      pin: "87654321",
      clientKey: "reg-ok",
    });
    assert.equal(reg.ok, true);
    if (!reg.ok) return;
    assert.ok(reg.recoveryCode.startsWith("RUKU-REC-"));
    assert.ok(listOwnerUsers().some((u) => u.username === "nusrat"));

    const badReset = resetOwnerPassword({
      username: "nusrat",
      recoveryCode: "RUKU-REC-0000-0000",
      newPassword: "ResetPass!99",
      clientKey: "rst-bad",
    });
    assert.equal(badReset.ok, false);

    const okReset = resetOwnerPassword({
      username: "nusrat",
      recoveryCode: reg.recoveryCode,
      newPassword: "ResetPass!99",
      newPin: "11223344",
      clientKey: "rst-ok",
    });
    assert.equal(okReset.ok, true);

    const oldLogin = verifyOwnerCredentials({
      username: "nusrat",
      password: "ManagerPass!2026",
      clientKey: "login-old-after-reset",
    });
    assert.equal(oldLogin.ok, false);

    const newLogin = verifyOwnerCredentials({
      username: "nusrat",
      password: "ResetPass!99",
      clientKey: "login-new-after-reset",
    });
    assert.equal(newLogin.ok, true);
    if (!newLogin.ok) return;
    assert.equal(newLogin.requiresTwoStep, true);
    assert.ok(newLogin.challengeToken);

    const wrongPin = verifyTwoStepPin({
      challengeToken: newLogin.challengeToken,
      pin: "00000000",
      clientKey: "2fa-wrong",
    });
    assert.equal(wrongPin.ok, false);

    const rightPin = verifyTwoStepPin({
      challengeToken: newLogin.challengeToken,
      pin: "11223344",
      clientKey: "2fa-ok",
    });
    assert.equal(rightPin.ok, true);

    const rotatedPin = updateTwoStepPin({
      username: "nusrat",
      currentPassword: "ResetPass!99",
      newPin: "99887766",
    });
    assert.equal(rotatedPin.ok, true);
  });

  it("orchestrates Phase 1-3 Multi-Agent routing, conversational COD checkout, and Owner Copilot", async () => {
    // Seed an initial order so tracking + owner analytics have live data
    const { order: initialOrder } = createOrder({
      customerName: "Tanvir Ahmed",
      phone: "01755667788",
      address: "Road 7, Block C, Mirpur",
      area: "Mirpur",
      items: [{ productId: "cb-19", quantity: 2 }],
    });

    // Phase 1: Multi-intent Supervisor (Custom Cake Quote + Live Order Tracking in one prompt)
    const multiIntent = await runCakeBerryAgent(
      `2 pound chocolate cake koto? r ${initialOrder.orderCode} track koro`
    );
    assert.ok(multiIntent.customCakeQuote);
    assert.equal(multiIntent.trackedOrder?.orderCode, initialOrder.orderCode);
    assert.ok(
      multiIntent.agentsInvolved?.some((a) => a.agent === "supervisor") &&
        multiIntent.agentsInvolved?.some((a) => a.agent === "menu_cake") &&
        multiIntent.agentsInvolved?.some((a) => a.agent === "order_checkout")
    );

    // Phase 2: Conversational COD Checkout (Step A: draft with missing details -> Step B: confirm order)
    const draftTurn = await runCakeBerryAgent("1টা খেজুর গুড়ের কেক অর্ডার করো");
    assert.ok(draftTurn.orderDraft);
    assert.ok(draftTurn.orderDraft!.items.some((i) => i.productId === "cb-01"));
    assert.ok(draftTurn.orderDraft!.missingFields.length > 0);

    const beforeStock = getProductById("cb-01")!.stock;
    const confirmedTurn = await runCakeBerryAgent(
      "নাম: Sadia Rahman, ফোন: 01812345678, এলাকা: Dhanmondi, ঠিকানা: House 15 Road 6",
      { pendingOrderDraft: draftTurn.orderDraft }
    );
    assert.ok(confirmedTurn.placedOrder);
    assert.equal(confirmedTurn.placedOrder!.sourceChannel, "agent");
    assert.equal(getProductById("cb-01")!.stock, beforeStock - 1);

    // Phase 3: Owner Operations Copilot (sales, digest, Facebook boost recommendation)
    const ownerReply = await runOwnerCopilotAgent(
      "আজকের বিক্রি, ডেইলি ডাইজেস্ট ও ফেসবুক বুস্ট ক্যাম্পেইন তৈরি করো"
    );
    assert.ok(ownerReply.ownerInsights);
    assert.equal(ownerReply.ownerInsights!.totalOrders, 2);
    assert.ok(ownerReply.fbPostDraft);
    assert.ok(
      ownerReply.agentsInvolved?.some((a) => a.agent === "owner_ops") &&
        ownerReply.agentsInvolved?.some((a) => a.agent === "facebook_growth")
    );
  });
});
