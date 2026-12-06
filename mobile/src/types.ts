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
  imageUrl?: string;
  accentColor: string;
}

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  phone: string;
  area: string;
  status: string;
  totalBdt: number;
  paymentMethod: "COD";
}

export interface AgentResponse {
  replyBn: string;
  replyEn: string;
  suggestedProducts: Product[];
}
