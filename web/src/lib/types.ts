export type Locale = "bn" | "en";

export type CategorySlug =
  | "winter-cakes"
  | "signature-cakes"
  | "pastry"
  | "singara-somocha"
  | "food-processing";

export type ArtworkKind =
  | "winter-cake"
  | "celebration-cake"
  | "pastry"
  | "singara"
  | "somocha"
  | "roll-patties"
  | "pantry";

export interface Product {
  id: string;
  slug: string;
  category: CategorySlug;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  priceBdt: number;
  unitLabelBn: string;
  unitLabelEn: string;
  isWinterSpecial: boolean;
  isFeatured: boolean;
  stock: number;
  prepMinutes: number;
  artwork: ArtworkKind;
  imageUrl?: string;
  accentColor: string;
  soldCount: number;
  rating: number;
  reviewCount: number;
  tags: string[];
  active: boolean;
}

export interface ProductReview {
  id: string;
  productId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export interface OrderItemInput {
  productId: string;
  quantity: number;
  customNote?: string;
}

export interface OrderItemRecord {
  productId: string;
  nameBn: string;
  nameEn: string;
  quantity: number;
  unitPriceBdt: number;
  lineTotalBdt: number;
  customNote?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  phone: string;
  address: string;
  area: string;
  paymentMethod: "COD";
  status: OrderStatus;
  subtotalBdt: number;
  deliveryFeeBdt: number;
  totalBdt: number;
  notes?: string;
  sourceChannel: "web" | "mobile" | "facebook" | "agent";
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  items: OrderItemRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface AutomationLog {
  id: string;
  eventType:
    | "order_created"
    | "order_status_changed"
    | "low_stock_alert"
    | "facebook_post_generated"
    | "facebook_visit_tracked"
    | "daily_promo_digest";
  title: string;
  channel: "kitchen" | "whatsapp_sms" | "facebook_page" | "inventory" | "analytics";
  status: "executed" | "queued";
  payloadJson: string;
  createdAt: string;
}

export interface FacebookCampaign {
  id: string;
  title: string;
  campaignSlug: string;
  targetCategory: CategorySlug | "all";
  captionBn: string;
  captionEn: string;
  hashtags: string;
  ctaUrl: string;
  budgetPerDayBdt: number;
  status: "draft" | "scheduled" | "active";
  clicks: number;
  conversions: number;
  createdAt: string;
}

export type AgentRoleId =
  | "supervisor"
  | "menu_cake"
  | "order_checkout"
  | "facebook_growth"
  | "owner_ops";

export interface AgentStepTrace {
  agent: AgentRoleId;
  roleBn: string;
  roleEn: string;
  status: "completed" | "needs_info";
  summary: string;
}

export interface AgentChatHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AgentOrderDraft {
  items: Array<{
    productId: string;
    nameBn: string;
    nameEn: string;
    quantity: number;
    unitPriceBdt: number;
  }>;
  customerName?: string;
  phone?: string;
  area?: string;
  address?: string;
  notes?: string;
  missingFields: Array<"customerName" | "phone" | "area" | "address">;
  estimatedSubtotalBdt: number;
}

export interface AgentOwnerInsights {
  totalOrders: number;
  pendingOrders: number;
  totalRevenueBdt: number;
  facebookOrders: number;
  lowStockProducts: Array<{
    id: string;
    nameBn: string;
    nameEn: string;
    stock: number;
  }>;
  topCampaigns: Array<{
    title: string;
    clicks: number;
    conversions: number;
  }>;
}

export interface AgentToolTrace {
  tool: string;
  summary: string;
}

export interface AgentChatResponse {
  replyBn: string;
  replyEn: string;
  suggestedProducts: Product[];
  quickCartItems?: Array<{ productId: string; quantity: number }>;
  customCakeQuote?: {
    flavor: string;
    weightPound: number;
    estimatedPriceBdt: number;
    prepHours: number;
    message?: string;
  };
  fbPostDraft?: {
    captionBn: string;
    captionEn: string;
    utmUrl: string;
  };
  agentsInvolved?: AgentStepTrace[];
  trackedOrder?: Order | null;
  placedOrder?: Order | null;
  orderDraft?: AgentOrderDraft | null;
  ownerInsights?: AgentOwnerInsights;
  toolsUsed: AgentToolTrace[];
}

export interface FacebookIntegrationConfig {
  pageId: string;
  pageAccessToken: string;
  publicBaseUrl: string;
  configured: boolean;
}

export interface FacebookAutoPostResult {
  publishedLive: boolean;
  mode: "live_graph_api" | "preview_queued";
  facebookPostId?: string;
  errorMessage?: string;
  campaign: FacebookCampaign;
  captionBn: string;
  captionEn: string;
  utmUrl: string;
  toolsUsed: AgentToolTrace[];
}

export type CertificateCategory =
  | "food-safety"
  | "training"
  | "business-license"
  | "award";

export interface Certificate {
  id: string;
  titleBn: string;
  titleEn: string;
  issuerBn: string;
  issuerEn: string;
  certificateNo: string;
  issuedDate: string;
  category: CertificateCategory;
  descriptionBn: string;
  descriptionEn: string;
  imageUrl?: string | null;
  verified: boolean;
  createdAt: string;
}
