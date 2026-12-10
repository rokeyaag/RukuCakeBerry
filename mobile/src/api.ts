import { NativeModules } from "react-native";
import type {
  AgentChatHistoryTurn,
  AgentOrderDraft,
  AgentResponse,
  Order,
  Product,
} from "./types";

declare const process:
  | { env?: Record<string, string | undefined> }
  | undefined;

function resolveApiBaseUrl(): string {
  const envUrl =
    typeof process !== "undefined" ? process?.env?.EXPO_PUBLIC_API_URL : undefined;
  if (envUrl) {
    return envUrl;
  }
  const scriptURL: string | undefined = NativeModules.SourceCode?.scriptURL;
  if (scriptURL) {
    try {
      const host = new URL(scriptURL).hostname;
      if (host && host !== "localhost" && host !== "127.0.0.1") {
        return `http://${host}:3000`;
      }
    } catch {
      // Fallback to localhost below
    }
  }
  return "http://localhost:3000";
}

export const API_BASE_URL = resolveApiBaseUrl();

export async function fetchProducts(): Promise<Product[]> {
  const res = await fetch(`${API_BASE_URL}/api/products`);
  if (!res.ok) {
    throw new Error("Could not load RukuCakeBerry menu");
  }
  const data = (await res.json()) as { products: Product[] };
  return data.products;
}

export async function placeCodOrder(payload: {
  customerName: string;
  phone: string;
  area: string;
  address: string;
  notes?: string;
  items: Array<{ productId: string; quantity: number }>;
}): Promise<Order> {
  const res = await fetch(`${API_BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      sourceChannel: "mobile",
    }),
  });
  const data = (await res.json()) as { order?: Order; error?: string };
  if (!res.ok || !data.order) {
    throw new Error(data.error ?? "Order submission failed");
  }
  return data.order;
}

export async function askCakeBerryAgent(
  message: string,
  options?: {
    history?: AgentChatHistoryTurn[];
    pendingOrderDraft?: AgentOrderDraft | null;
  }
): Promise<AgentResponse> {
  const res = await fetch(`${API_BASE_URL}/api/agent/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      history: options?.history,
      pendingOrderDraft: options?.pendingOrderDraft,
    }),
  });
  if (!res.ok) {
    throw new Error("Agent unavailable");
  }
  return (await res.json()) as AgentResponse;
}

export async function trackOrders(query: string): Promise<Order[]> {
  const res = await fetch(
    `${API_BASE_URL}/api/orders?q=${encodeURIComponent(query)}`
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { orders: Order[] };
  return data.orders;
}

export interface ProductReviewItem {
  id: string;
  productId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export async function fetchProductReviews(
  productId: string
): Promise<ProductReviewItem[]> {
  const res = await fetch(
    `${API_BASE_URL}/api/reviews?productId=${encodeURIComponent(productId)}`
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { reviews: ProductReviewItem[] };
  return data.reviews;
}

export async function submitProductReview(payload: {
  productId: string;
  reviewerName: string;
  rating: number;
  comment: string;
}): Promise<{ review: ProductReviewItem; product: Product }> {
  const res = await fetch(`${API_BASE_URL}/api/reviews`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    review?: ProductReviewItem;
    product?: Product;
    error?: string;
  };
  if (!res.ok || !data.review || !data.product) {
    throw new Error(data.error ?? "Review submission failed");
  }
  return { review: data.review, product: data.product };
}
