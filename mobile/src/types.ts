export type Locale = "bn" | "en";

export type CategorySlug =
  | "winter-cakes"
  | "signature-cakes"
  | "pastry"
  | "singara-somocha"
  | "food-processing";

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
  stock: number;
  soldCount?: number;
  rating?: number;
  reviewCount?: number;
  imageUrl?: string;
  accentColor: string;
}

export interface OrderItem {
  productId: string;
  nameBn: string;
  nameEn: string;
  quantity: number;
  unitPriceBdt: number;
  lineTotalBdt: number;
}

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  phone: string;
  area: string;
  address?: string;
  status: string;
  subtotalBdt?: number;
  deliveryFeeBdt?: number;
  totalBdt: number;
  paymentMethod: "COD";
  items?: OrderItem[];
  createdAt?: string;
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

export interface AgentResponse {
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
}
