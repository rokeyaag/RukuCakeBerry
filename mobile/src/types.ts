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

export interface AgentResponse {
  replyBn: string;
  replyEn: string;
  suggestedProducts: Product[];
}
