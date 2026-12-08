import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { BRAND_INFO } from "../lib/i18n";
import type {
  AutomationLog,
  CategorySlug,
  Certificate,
  CertificateCategory,
  FacebookCampaign,
  FacebookIntegrationConfig,
  Order,
  OrderItemInput,
  OrderItemRecord,
  OrderStatus,
  Product,
  ProductReview,
} from "../lib/types";
import { SEED_PRODUCTS } from "./catalog-seed";

const globalForDb = globalThis as typeof globalThis & {
  __rukucakeberryDb?: DatabaseSync | null;
  __rukucakeberryDbPath?: string | null;
};

function resolveDbPath(): string {
  if (process.env.CAKEBERRY_DB_PATH) {
    return process.env.CAKEBERRY_DB_PATH;
  }
  return path.join(process.cwd(), "data", "cakeberry.db");
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDbPath();
  if (
    globalForDb.__rukucakeberryDb &&
    globalForDb.__rukucakeberryDbPath === targetPath
  ) {
    return globalForDb.__rukucakeberryDb;
  }
  if (globalForDb.__rukucakeberryDb) {
    try {
      globalForDb.__rukucakeberryDb.close();
    } catch {
      // ignore close errors on stale handle
    }
    globalForDb.__rukucakeberryDb = null;
  }
  if (targetPath !== ":memory:") {
    mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  try {
    db.exec("PRAGMA busy_timeout = 5000;");
    if (targetPath !== ":memory:") {
      // Avoid Windows WAL/SHM disk I/O lock errors (errcode 8714) across dev route bundles
      db.exec("PRAGMA journal_mode = DELETE;");
    }
  } catch {
    // Fallback cleanly if filesystem locks prevent pragma update
  }
  initSchema(db);
  seedInitialData(db);
  globalForDb.__rukucakeberryDb = db;
  globalForDb.__rukucakeberryDbPath = targetPath;
  return db;
}

export function resetDbForTests(): void {
  if (globalForDb.__rukucakeberryDb) {
    try {
      globalForDb.__rukucakeberryDb.close();
    } catch {
      // ignore close errors during test reset
    }
    globalForDb.__rukucakeberryDb = null;
    globalForDb.__rukucakeberryDbPath = null;
  }
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      name_bn TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_bn TEXT NOT NULL,
      description_en TEXT NOT NULL,
      price_bdt INTEGER NOT NULL,
      unit_label_bn TEXT NOT NULL,
      unit_label_en TEXT NOT NULL,
      is_winter_special INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      prep_minutes INTEGER NOT NULL DEFAULT 30,
      artwork TEXT NOT NULL,
      image_url TEXT,
      accent_color TEXT NOT NULL,
      sold_count INTEGER NOT NULL DEFAULT 0,
      rating REAL NOT NULL DEFAULT 4.8,
      review_count INTEGER NOT NULL DEFAULT 0,
      tags_json TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      reviewer_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      area TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'COD',
      status TEXT NOT NULL DEFAULT 'pending',
      subtotal_bdt INTEGER NOT NULL,
      delivery_fee_bdt INTEGER NOT NULL,
      total_bdt INTEGER NOT NULL,
      notes TEXT,
      source_channel TEXT NOT NULL DEFAULT 'web',
      utm_source TEXT,
      utm_medium TEXT,
      utm_campaign TEXT,
      items_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS automation_logs (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      channel TEXT NOT NULL,
      status TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS facebook_campaigns (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      campaign_slug TEXT NOT NULL UNIQUE,
      target_category TEXT NOT NULL,
      caption_bn TEXT NOT NULL,
      caption_en TEXT NOT NULL,
      hashtags TEXT NOT NULL,
      cta_url TEXT NOT NULL,
      budget_per_day_bdt INTEGER NOT NULL DEFAULT 300,
      status TEXT NOT NULL DEFAULT 'active',
      clicks INTEGER NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS owner_users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      contact TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'owner',
      password_hash TEXT NOT NULL,
      recovery_code_hash TEXT NOT NULL DEFAULT '',
      two_step_enabled INTEGER NOT NULL DEFAULT 1,
      two_step_pin_hash TEXT NOT NULL DEFAULT '',
      is_starter INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id TEXT PRIMARY KEY,
      title_bn TEXT NOT NULL,
      title_en TEXT NOT NULL,
      issuer_bn TEXT NOT NULL,
      issuer_en TEXT NOT NULL,
      certificate_no TEXT NOT NULL DEFAULT '',
      issued_date TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'training',
      description_bn TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      image_url TEXT,
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
  `);

  const cols = db.prepare("PRAGMA table_info(products)").all() as Array<{
    name: string;
  }>;
  if (!cols.some((c) => c.name === "image_url")) {
    db.exec("ALTER TABLE products ADD COLUMN image_url TEXT;");
  }
  if (!cols.some((c) => c.name === "sold_count")) {
    db.exec("ALTER TABLE products ADD COLUMN sold_count INTEGER NOT NULL DEFAULT 0;");
  }
  if (!cols.some((c) => c.name === "rating")) {
    db.exec("ALTER TABLE products ADD COLUMN rating REAL NOT NULL DEFAULT 4.8;");
  }
  if (!cols.some((c) => c.name === "review_count")) {
    db.exec("ALTER TABLE products ADD COLUMN review_count INTEGER NOT NULL DEFAULT 0;");
  }

  const userCols = db.prepare("PRAGMA table_info(owner_users)").all() as Array<{
    name: string;
  }>;
  if (!userCols.some((c) => c.name === "two_step_enabled")) {
    db.exec(
      "ALTER TABLE owner_users ADD COLUMN two_step_enabled INTEGER NOT NULL DEFAULT 1;"
    );
  }
  if (!userCols.some((c) => c.name === "two_step_pin_hash")) {
    db.exec(
      "ALTER TABLE owner_users ADD COLUMN two_step_pin_hash TEXT NOT NULL DEFAULT '';"
    );
  }
}

function seedInitialData(db: DatabaseSync): void {
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM products").get() as {
    cnt: number;
  };
  if (countRow.cnt === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, slug, category, name_bn, name_en, description_bn, description_en,
        price_bdt, unit_label_bn, unit_label_en, is_winter_special, is_featured,
        stock, prep_minutes, artwork, image_url, accent_color, sold_count, rating, review_count, tags_json, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of SEED_PRODUCTS) {
      insertProduct.run(
        p.id,
        p.slug,
        p.category,
        p.nameBn,
        p.nameEn,
        p.descriptionBn,
        p.descriptionEn,
        p.priceBdt,
        p.unitLabelBn,
        p.unitLabelEn,
        p.isWinterSpecial ? 1 : 0,
        p.isFeatured ? 1 : 0,
        p.stock,
        p.prepMinutes,
        p.artwork,
        p.imageUrl ?? `/products/${p.id}.jpg`,
        p.accentColor,
        p.soldCount,
        p.rating,
        p.reviewCount,
        JSON.stringify(p.tags),
        p.active ? 1 : 0
      );
    }
  } else {
    const insertMissing = db.prepare(`
      INSERT OR IGNORE INTO products (
        id, slug, category, name_bn, name_en, description_bn, description_en,
        price_bdt, unit_label_bn, unit_label_en, is_winter_special, is_featured,
        stock, prep_minutes, artwork, image_url, accent_color, sold_count, rating, review_count, tags_json, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const syncStmt = db.prepare(`
      UPDATE products
      SET image_url = ?, name_bn = ?, name_en = ?, description_bn = ?, description_en = ?, slug = ?, accent_color = ?, tags_json = ?
      WHERE id = ?
    `);
    const syncIds = new Set(["cb-01", "cb-02", "cb-03", "cb-04", "cb-05", "cb-06", "cb-08"]);
    for (const p of SEED_PRODUCTS) {
      insertMissing.run(
        p.id,
        p.slug,
        p.category,
        p.nameBn,
        p.nameEn,
        p.descriptionBn,
        p.descriptionEn,
        p.priceBdt,
        p.unitLabelBn,
        p.unitLabelEn,
        p.isWinterSpecial ? 1 : 0,
        p.isFeatured ? 1 : 0,
        p.stock,
        p.prepMinutes,
        p.artwork,
        p.imageUrl ?? `/products/${p.id}.jpg`,
        p.accentColor,
        p.soldCount,
        p.rating,
        p.reviewCount,
        JSON.stringify(p.tags),
        p.active ? 1 : 0
      );
      db.prepare(
        "UPDATE products SET sold_count = CASE WHEN sold_count = 0 THEN ? ELSE sold_count END, review_count = CASE WHEN review_count = 0 THEN ? ELSE review_count END, rating = CASE WHEN rating = 0 THEN ? ELSE rating END WHERE id = ?"
      ).run(p.soldCount, p.reviewCount, p.rating, p.id);
      if (syncIds.has(p.id)) {
        syncStmt.run(
          p.imageUrl ?? `/products/${p.id}.jpg`,
          p.nameBn,
          p.nameEn,
          p.descriptionBn,
          p.descriptionEn,
          p.slug,
          p.accentColor,
          JSON.stringify(p.tags),
          p.id
        );
      } else {
        db.prepare("UPDATE products SET image_url = COALESCE(image_url, ?) WHERE id = ?").run(
          p.imageUrl ?? `/products/${p.id}.jpg`,
          p.id
        );
      }
    }
  }

  const revCount = db
    .prepare("SELECT COUNT(*) as cnt FROM product_reviews")
    .get() as { cnt: number };
  if (revCount.cnt === 0) {
    const now = new Date().toISOString();
    const insertRev = db.prepare(`
      INSERT INTO product_reviews (id, product_id, reviewer_name, rating, comment, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertRev.run(
      "rev_seed_1",
      "cb-30",
      "তাসনিম আক্তার",
      5,
      "লবঙ্গ লতিকা একেবারে ঘরোয়া স্বাদের আর দারুণ মচমচে! শীতের সন্ধ্যায় সবার খুব পছন্দ হয়েছে।",
      now
    );
    insertRev.run(
      "rev_seed_2",
      "cb-29",
      "Farhan Ahmed",
      5,
      "Soft butter pound cake slices with zero artificial taste. Goes great with evening tea!",
      now
    );
    insertRev.run(
      "rev_seed_3",
      "cb-19",
      "সাবরিনা রহমান",
      5,
      "আলু সিঙ্গারা একদম গরম আর মচমচে ডেলিভারি পেয়েছি।",
      now
    );
    insertRev.run(
      "rev_seed_4",
      "cb-02",
      "Mahmudul Hasan",
      5,
      "Dark chocolate & golden pearl cake looked gorgeous for our family dinner.",
      now
    );
  }

  const fbCount = db
    .prepare("SELECT COUNT(*) as cnt FROM facebook_campaigns")
    .get() as { cnt: number };
  if (fbCount.cnt === 0) {
    const now = new Date().toISOString();
    const insertCampaign = db.prepare(`
      INSERT INTO facebook_campaigns (
        id, title, campaign_slug, target_category, caption_bn, caption_en,
        hashtags, cta_url, budget_per_day_bdt, status, clicks, conversions, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertCampaign.run(
      "fb-winter-gur",
      "Winter Khejur Gur Cake Boost",
      "winter-khejur-gur-2026",
      "winter-cakes",
      "শীতের সন্ধ্যায় গরম চা আর রোকেয়া বেগমের হাতে তৈরি খাঁটি খেজুর গুড়ের কেক! প্রতি কামড়ে পাবেন ঘরোয়া যত্ন — RukuCakeBerry: প্রতিটি কামড়ে মিষ্টি ভালোবাসা। আজই ওয়েবসাইট (www.rukucakeberry.com) থেকে ক্যাশ অন ডেলিভারিতে অর্ডার করুন!",
      "Warm winter evenings deserve Rokeya Begum's authentic Khejur Gur Winter Cake! Baked fresh with pure date molasses. RukuCakeBerry — Protiti kamore misty valobasa. Order Cash on Delivery at www.rukucakeberry.com!",
      "#RukuCakeBerry #ProtitiKamoreMistyValobasa #WinterCake #KhejurGurCake #HomemadeBangladesh",
      "/?utm_source=facebook&utm_medium=boost&utm_campaign=winter-khejur-gur-2026&category=winter-cakes",
      450,
      "active",
      142,
      19,
      now
    );
    insertCampaign.run(
      "fb-snacks-evening",
      "Singara & Somocha Evening Combo",
      "evening-singara-somocha",
      "singara-somocha",
      "বিকেলের আড্ডা জমে উঠুক গরম মচমচে কলিজা সিঙ্গারা, চিকেন সমুচা আর পেস্ট্রির সাথে! ফ্রেশ অথবা ফ্রোজেন প্যাক অর্ডার করুন RukuCakeBerry (www.rukucakeberry.com) ওয়েব ও মোবাইল অ্যাপ থেকে।",
      "Make your evening tea time unforgettable with crispy Kolija Singara, Chicken Somocha, and fresh pastry slices from RukuCakeBerry! Order fresh or frozen packs via Cash on Delivery at www.rukucakeberry.com.",
      "#RukuCakeBerry #Singara #Somocha #EveningSnacks #FoodProcessingBD",
      "/?utm_source=facebook&utm_medium=page_post&utm_campaign=evening-singara-somocha&category=singara-somocha",
      300,
      "active",
      89,
      14,
      now
    );
  } else {
    db.prepare(
      `UPDATE facebook_campaigns
       SET caption_bn = REPLACE(REPLACE(caption_bn, 'CakeBerry', 'RukuCakeBerry'), 'Cake Berry', 'RukuCakeBerry'),
           caption_en = REPLACE(REPLACE(caption_en, 'CakeBerry', 'RukuCakeBerry'), 'Cake Berry', 'RukuCakeBerry'),
           hashtags = REPLACE(hashtags, '#CakeBerry', '#RukuCakeBerry')
       WHERE caption_bn LIKE '%CakeBerry%' OR caption_en LIKE '%CakeBerry%' OR hashtags LIKE '%#CakeBerry%'`
    ).run();
  }
}

function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    slug: String(row.slug),
    category: row.category as CategorySlug,
    nameBn: String(row.name_bn),
    nameEn: String(row.name_en),
    descriptionBn: String(row.description_bn),
    descriptionEn: String(row.description_en),
    priceBdt: Number(row.price_bdt),
    unitLabelBn: String(row.unit_label_bn),
    unitLabelEn: String(row.unit_label_en),
    isWinterSpecial: Number(row.is_winter_special) === 1,
    isFeatured: Number(row.is_featured) === 1,
    stock: Number(row.stock),
    prepMinutes: Number(row.prep_minutes),
    artwork: row.artwork as Product["artwork"],
    imageUrl: row.image_url ? String(row.image_url) : `/products/${String(row.id)}.jpg`,
    accentColor: String(row.accent_color),
    soldCount: Number(row.sold_count ?? 0),
    rating: Number(row.rating ?? 4.8),
    reviewCount: Number(row.review_count ?? 0),
    tags: JSON.parse(String(row.tags_json)) as string[],
    active: Number(row.active) === 1,
  };
}

function mapOrderRow(row: Record<string, unknown>): Order {
  return {
    id: String(row.id),
    orderCode: String(row.order_code),
    customerName: String(row.customer_name),
    phone: String(row.phone),
    address: String(row.address),
    area: String(row.area),
    paymentMethod: "COD",
    status: row.status as OrderStatus,
    subtotalBdt: Number(row.subtotal_bdt),
    deliveryFeeBdt: Number(row.delivery_fee_bdt),
    totalBdt: Number(row.total_bdt),
    notes: row.notes ? String(row.notes) : undefined,
    sourceChannel: row.source_channel as Order["sourceChannel"],
    utmSource: row.utm_source ? String(row.utm_source) : undefined,
    utmMedium: row.utm_medium ? String(row.utm_medium) : undefined,
    utmCampaign: row.utm_campaign ? String(row.utm_campaign) : undefined,
    items: JSON.parse(String(row.items_json)) as OrderItemRecord[],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listProducts(filters?: {
  category?: string;
  winterOnly?: boolean;
  query?: string;
  includeInactive?: boolean;
}): Product[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM products ORDER BY id ASC").all() as Record<
    string,
    unknown
  >[];
  let products = rows.map(mapProductRow);

  if (!filters?.includeInactive) {
    products = products.filter((p) => p.active);
  }
  if (filters?.category && filters.category !== "all") {
    products = products.filter((p) => p.category === filters.category);
  }
  if (filters?.winterOnly) {
    products = products.filter((p) => p.isWinterSpecial);
  }
  if (filters?.query && filters.query.trim()) {
    const q = filters.query.trim().toLowerCase();
    products = products.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(q) ||
        p.nameBn.toLowerCase().includes(q) ||
        p.descriptionEn.toLowerCase().includes(q) ||
        p.descriptionBn.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }
  return products;
}

export function getProductById(id: string): Product | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapProductRow(row) : null;
}

export function updateProductStockOrStatus(
  id: string,
  updates: { stock?: number; priceBdt?: number; active?: boolean }
): Product | null {
  const db = getDb();
  const existing = getProductById(id);
  if (!existing) return null;

  const nextStock =
    typeof updates.stock === "number" ? Math.max(0, Math.floor(updates.stock)) : existing.stock;
  const nextPrice =
    typeof updates.priceBdt === "number"
      ? Math.max(10, Math.floor(updates.priceBdt))
      : existing.priceBdt;
  const nextActive =
    typeof updates.active === "boolean" ? (updates.active ? 1 : 0) : existing.active ? 1 : 0;

  db.prepare(
    "UPDATE products SET stock = ?, price_bdt = ?, active = ? WHERE id = ?"
  ).run(nextStock, nextPrice, nextActive, id);

  return getProductById(id);
}

export function createOrder(input: {
  customerName: string;
  phone: string;
  address: string;
  area: string;
  notes?: string;
  sourceChannel?: Order["sourceChannel"];
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  items: OrderItemInput[];
}): { order: Order; lowStockProducts: Product[] } {
  const db = getDb();
  if (!input.items.length) {
    throw new Error("Order must include at least one item.");
  }

  const orderItems: OrderItemRecord[] = [];
  const lowStockProducts: Product[] = [];
  let subtotalBdt = 0;

  for (const item of input.items) {
    const product = getProductById(item.productId);
    if (!product || !product.active) {
      throw new Error(`Product not available: ${item.productId}`);
    }
    const qty = Math.max(1, Math.floor(item.quantity));
    if (product.stock < qty) {
      throw new Error(
        `Insufficient stock for ${product.nameEn} (available: ${product.stock})`
      );
    }
    const lineTotalBdt = product.priceBdt * qty;
    subtotalBdt += lineTotalBdt;
    orderItems.push({
      productId: product.id,
      nameBn: product.nameBn,
      nameEn: product.nameEn,
      quantity: qty,
      unitPriceBdt: product.priceBdt,
      lineTotalBdt,
      customNote: item.customNote,
    });
  }

  // Deduct stock and increment sold count atomically
  for (const item of orderItems) {
    db.prepare(
      "UPDATE products SET stock = stock - ?, sold_count = sold_count + ? WHERE id = ?"
    ).run(item.quantity, item.quantity, item.productId);
    const updated = getProductById(item.productId);
    if (updated && updated.stock <= 5) {
      lowStockProducts.push(updated);
    }
  }

  const deliveryFeeBdt =
    subtotalBdt >= BRAND_INFO.freeDeliveryThresholdBdt
      ? 0
      : BRAND_INFO.deliveryFeeBdt;
  const totalBdt = subtotalBdt + deliveryFeeBdt;
  const now = new Date().toISOString();
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM orders").get() as {
    cnt: number;
  };
  const orderCode = `CB-${1001 + countRow.cnt}`;
  const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const sourceChannel =
    input.sourceChannel ??
    (input.utmSource?.toLowerCase() === "facebook" ? "facebook" : "web");

  db.prepare(`
    INSERT INTO orders (
      id, order_code, customer_name, phone, address, area, payment_method, status,
      subtotal_bdt, delivery_fee_bdt, total_bdt, notes, source_channel,
      utm_source, utm_medium, utm_campaign, items_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'COD', 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    orderCode,
    input.customerName.trim(),
    input.phone.trim(),
    input.address.trim(),
    input.area.trim(),
    subtotalBdt,
    deliveryFeeBdt,
    totalBdt,
    input.notes?.trim() ?? null,
    sourceChannel,
    input.utmSource ?? null,
    input.utmMedium ?? null,
    input.utmCampaign ?? null,
    JSON.stringify(orderItems),
    now,
    now
  );

  if (input.utmCampaign) {
    db.prepare(
      "UPDATE facebook_campaigns SET conversions = conversions + 1 WHERE campaign_slug = ?"
    ).run(input.utmCampaign);
  }

  const created = getOrderByCodeOrId(orderCode);
  if (!created) {
    throw new Error("Failed to load created order.");
  }
  return { order: created, lowStockProducts };
}

export function listOrders(query?: string): Order[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM orders ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  let orders = rows.map(mapOrderRow);
  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    orders = orders.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q)
    );
  }
  return orders;
}

export function getOrderByCodeOrId(codeOrId: string): Order | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM orders WHERE UPPER(order_code) = UPPER(?) OR id = ? OR phone = ?"
    )
    .get(codeOrId.trim(), codeOrId.trim(), codeOrId.trim()) as
    | Record<string, unknown>
    | undefined;
  return row ? mapOrderRow(row) : null;
}

export function updateOrderStatus(
  idOrCode: string,
  status: OrderStatus
): Order | null {
  const db = getDb();
  const existing = getOrderByCodeOrId(idOrCode);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(
    status,
    now,
    existing.id
  );
  return getOrderByCodeOrId(existing.id);
}

export function insertAutomationLog(entry: {
  eventType: AutomationLog["eventType"];
  title: string;
  channel: AutomationLog["channel"];
  status?: AutomationLog["status"];
  payload: Record<string, unknown>;
}): AutomationLog {
  const db = getDb();
  const id = `auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const status = entry.status ?? "executed";
  const payloadJson = JSON.stringify(entry.payload);

  db.prepare(`
    INSERT INTO automation_logs (id, event_type, title, channel, status, payload_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, entry.eventType, entry.title, entry.channel, status, payloadJson, now);

  return {
    id,
    eventType: entry.eventType,
    title: entry.title,
    channel: entry.channel,
    status,
    payloadJson,
    createdAt: now,
  };
}

export function listAutomationLogs(limit = 30): AutomationLog[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM automation_logs ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    eventType: row.event_type as AutomationLog["eventType"],
    title: String(row.title),
    channel: row.channel as AutomationLog["channel"],
    status: row.status as AutomationLog["status"],
    payloadJson: String(row.payload_json),
    createdAt: String(row.created_at),
  }));
}

export function listFacebookCampaigns(): FacebookCampaign[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM facebook_campaigns ORDER BY created_at DESC")
    .all() as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    campaignSlug: String(row.campaign_slug),
    targetCategory: row.target_category as FacebookCampaign["targetCategory"],
    captionBn: String(row.caption_bn),
    captionEn: String(row.caption_en),
    hashtags: String(row.hashtags),
    ctaUrl: String(row.cta_url),
    budgetPerDayBdt: Number(row.budget_per_day_bdt),
    status: row.status as FacebookCampaign["status"],
    clicks: Number(row.clicks),
    conversions: Number(row.conversions),
    createdAt: String(row.created_at),
  }));
}

export function createFacebookCampaign(input: {
  title: string;
  campaignSlug: string;
  targetCategory: CategorySlug | "all";
  captionBn: string;
  captionEn: string;
  hashtags: string;
  ctaUrl: string;
  budgetPerDayBdt: number;
}): FacebookCampaign {
  const db = getDb();
  const id = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO facebook_campaigns (
      id, title, campaign_slug, target_category, caption_bn, caption_en,
      hashtags, cta_url, budget_per_day_bdt, status, clicks, conversions, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, 0, ?)
  `).run(
    id,
    input.title,
    input.campaignSlug,
    input.targetCategory,
    input.captionBn,
    input.captionEn,
    input.hashtags,
    input.ctaUrl,
    input.budgetPerDayBdt,
    now
  );

  return listFacebookCampaigns().find((c) => c.id === id)!;
}

export function trackFacebookVisit(campaignSlug?: string): void {
  const db = getDb();
  if (campaignSlug) {
    db.prepare(
      "UPDATE facebook_campaigns SET clicks = clicks + 1 WHERE campaign_slug = ?"
    ).run(campaignSlug);
  }
}

export function listAllReviews(limit = 12): Array<
  ProductReview & { productNameBn?: string; productNameEn?: string }
> {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT r.*, p.name_bn, p.name_en
       FROM product_reviews r
       LEFT JOIN products p ON p.id = r.product_id
       ORDER BY r.created_at DESC
       LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[];

  return rows.map((row) => ({
    id: String(row.id),
    productId: String(row.product_id),
    reviewerName: String(row.reviewer_name),
    rating: Number(row.rating),
    comment: String(row.comment),
    createdAt: String(row.created_at),
    productNameBn: row.name_bn ? String(row.name_bn) : undefined,
    productNameEn: row.name_en ? String(row.name_en) : undefined,
  }));
}

export function listProductReviews(productId: string): ProductReview[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM product_reviews WHERE product_id = ? ORDER BY created_at DESC LIMIT 20"
    )
    .all(productId) as Record<string, unknown>[];

  return rows.map((row) => ({
    id: String(row.id),
    productId: String(row.product_id),
    reviewerName: String(row.reviewer_name),
    rating: Number(row.rating),
    comment: String(row.comment),
    createdAt: String(row.created_at),
  }));
}

export function addProductReview(input: {
  productId: string;
  reviewerName: string;
  rating: number;
  comment: string;
}): { review: ProductReview; product: Product } {
  const db = getDb();
  const product = getProductById(input.productId);
  if (!product) {
    throw new Error("Product not found");
  }

  const clampedRating = Math.max(1, Math.min(5, Math.round(input.rating)));
  const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO product_reviews (id, product_id, reviewer_name, rating, comment, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.productId,
    input.reviewerName.trim(),
    clampedRating,
    input.comment.trim(),
    now
  );

  const nextCount = product.reviewCount + 1;
  const weighted =
    (product.rating * product.reviewCount + clampedRating) / nextCount;
  const nextRating = Number(weighted.toFixed(1));

  db.prepare(
    "UPDATE products SET rating = ?, review_count = ? WHERE id = ?"
  ).run(nextRating, nextCount, input.productId);

  const updatedProduct = getProductById(input.productId)!;
  return {
    review: {
      id,
      productId: input.productId,
      reviewerName: input.reviewerName.trim(),
      rating: clampedRating,
      comment: input.comment.trim(),
      createdAt: now,
    },
    product: updatedProduct,
  };
}

export function createProduct(input: {
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  category: CategorySlug;
  priceBdt: number;
  unitLabelBn: string;
  unitLabelEn: string;
  stock: number;
  isWinterSpecial?: boolean;
  isFeatured?: boolean;
  imageUrl?: string;
}): Product {
  const db = getDb();
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM products").get() as {
    cnt: number;
  };
  const nextNum = countRow.cnt + 1;
  const id = `cb-${String(nextNum).padStart(2, "0")}-${Date.now().toString().slice(-4)}`;
  const slugBase = input.nameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = `${slugBase || "cake-berry-item"}-${Date.now().toString().slice(-4)}`;

  const artworkByCat: Record<CategorySlug, Product["artwork"]> = {
    "winter-cakes": "winter-cake",
    "signature-cakes": "celebration-cake",
    pastry: "pastry",
    "singara-somocha": "singara",
    "food-processing": "pantry",
  };
  const colorByCat: Record<CategorySlug, string> = {
    "winter-cakes": "#b45309",
    "signature-cakes": "#9f1239",
    pastry: "#be123c",
    "singara-somocha": "#d97706",
    "food-processing": "#7c2d12",
  };

  const imageUrl = input.imageUrl ?? "/products/cb-01.jpg";
  const tags = [
    input.category,
    ...(input.isWinterSpecial ? ["winter"] : []),
    ...input.nameEn.toLowerCase().split(/\s+/).slice(0, 4),
  ];

  db.prepare(`
    INSERT INTO products (
      id, slug, category, name_bn, name_en, description_bn, description_en,
      price_bdt, unit_label_bn, unit_label_en, is_winter_special, is_featured,
      stock, prep_minutes, artwork, image_url, accent_color, sold_count, rating, review_count, tags_json, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 5.0, 0, ?, 1)
  `).run(
    id,
    slug,
    input.category,
    input.nameBn.trim(),
    input.nameEn.trim(),
    input.descriptionBn.trim(),
    input.descriptionEn.trim(),
    Math.max(10, Math.round(input.priceBdt)),
    input.unitLabelBn.trim(),
    input.unitLabelEn.trim(),
    input.isWinterSpecial ? 1 : 0,
    input.isFeatured ? 1 : 0,
    Math.max(0, Math.round(input.stock)),
    30,
    artworkByCat[input.category],
    imageUrl,
    colorByCat[input.category],
    JSON.stringify(tags)
  );

  return getProductById(id)!;
}

export function getFacebookConfig(): FacebookIntegrationConfig {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT key, value FROM app_settings WHERE key IN ('fb_page_id', 'fb_page_access_token', 'public_base_url')"
    )
    .all() as Array<{ key: string; value: string }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const pageId = (map.get("fb_page_id") ?? process.env.FB_PAGE_ID ?? "").trim();
  const pageAccessToken = (
    map.get("fb_page_access_token") ??
    process.env.FB_PAGE_ACCESS_TOKEN ??
    ""
  ).trim();
  const publicBaseUrl = (
    map.get("public_base_url") ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "https://www.rukucakeberry.com"
  ).trim();

  return {
    pageId,
    pageAccessToken,
    publicBaseUrl,
    configured: Boolean(pageId && pageAccessToken),
  };
}

export function getAppSetting(key: string): string | null {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM app_settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setAppSetting(key: string, value: string): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, value);
}

export function saveFacebookConfig(input: {
  pageId: string;
  pageAccessToken?: string;
  publicBaseUrl?: string;
}): FacebookIntegrationConfig {
  const db = getDb();
  const upsert = db.prepare(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  upsert.run("fb_page_id", input.pageId.trim());
  const nextToken = input.pageAccessToken?.trim();
  if (nextToken) {
    upsert.run("fb_page_access_token", nextToken);
  }
  if (input.publicBaseUrl !== undefined) {
    upsert.run("public_base_url", input.publicBaseUrl.trim() || "https://www.rukucakeberry.com");
  }
  return getFacebookConfig();
}

function mapCertificateRow(row: Record<string, unknown>): Certificate {
  return {
    id: String(row.id),
    titleBn: String(row.title_bn),
    titleEn: String(row.title_en),
    issuerBn: String(row.issuer_bn),
    issuerEn: String(row.issuer_en),
    certificateNo: String(row.certificate_no ?? ""),
    issuedDate: String(row.issued_date ?? ""),
    category: String(row.category ?? "training") as CertificateCategory,
    descriptionBn: String(row.description_bn ?? ""),
    descriptionEn: String(row.description_en ?? ""),
    imageUrl: row.image_url ? String(row.image_url) : null,
    verified: Boolean(row.verified),
    createdAt: String(row.created_at),
  };
}

export function listCertificates(): Certificate[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM certificates ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapCertificateRow);
}

export function createCertificate(input: {
  titleBn: string;
  titleEn?: string;
  issuerBn: string;
  issuerEn?: string;
  certificateNo?: string;
  issuedDate?: string;
  category?: CertificateCategory;
  descriptionBn?: string;
  descriptionEn?: string;
  imageUrl?: string | null;
  verified?: boolean;
}): Certificate {
  const db = getDb();
  const id = `cert-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
  const createdAt = new Date().toISOString();
  const titleBn = input.titleBn.trim();
  const titleEn = input.titleEn?.trim() || titleBn;
  const issuerBn = input.issuerBn.trim();
  const issuerEn = input.issuerEn?.trim() || issuerBn;
  const certificateNo = input.certificateNo?.trim() ?? "";
  const issuedDate = input.issuedDate?.trim() ?? "";
  const category = input.category ?? "training";
  const descriptionBn = input.descriptionBn?.trim() ?? "";
  const descriptionEn = input.descriptionEn?.trim() || descriptionBn;
  const imageUrl = input.imageUrl ?? null;
  const verified = input.verified ?? true ? 1 : 0;

  db.prepare(
    `INSERT INTO certificates (
      id, title_bn, title_en, issuer_bn, issuer_en, certificate_no, issued_date,
      category, description_bn, description_en, image_url, verified, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    titleBn,
    titleEn,
    issuerBn,
    issuerEn,
    certificateNo,
    issuedDate,
    category,
    descriptionBn,
    descriptionEn,
    imageUrl,
    verified,
    createdAt
  );

  const row = db.prepare("SELECT * FROM certificates WHERE id = ?").get(id) as Record<
    string,
    unknown
  >;
  return mapCertificateRow(row);
}

export function deleteCertificate(id: string): boolean {
  const db = getDb();
  const res = db.prepare("DELETE FROM certificates WHERE id = ?").run(id);
  return Number(res.changes) > 0;
}
