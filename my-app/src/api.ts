function resolveApiBase(): string {
  const fallback = `${window.location.protocol}//${window.location.hostname}:5000/api`;
  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (!envUrl) return fallback;

  const isLocalHost = (host: string) => host === "localhost" || host === "127.0.0.1";
  try {
    const parsed = new URL(envUrl);
    if (isLocalHost(parsed.hostname) && !isLocalHost(window.location.hostname)) {
      parsed.hostname = window.location.hostname;
      return parsed.toString().replace(/\/$/, "");
    }
  } catch {
    // ignore malformed URL and use it as-is
  }
  return envUrl;
}

const API_BASE = resolveApiBase();

export interface ApiProduct {
  _id?: string;
  barcode: string;
  name: string;
  price: number;
  stock: number;
  category?: string;
  isActive?: boolean;
}

export interface TransactionItemPayload {
  barcode: string;
  name: string;
  price: number;
  quantity: number;
}

export interface UpiPaymentItem {
  barcode: string;
  name: string;
  price: number;
  quantity: number;
}

export interface UpiPaymentRecord {
  _id: string;
  phoneNumber: string;
  utr: string;
  amount: number;
  subtotal: number;
  gst: number;
  discount: number;
  offerCode: string;
  items: UpiPaymentItem[];
  paymentMethod: string;
  payee: string;
  status: "pending" | "approved" | "rejected";
  note?: string;
  transactionId?: string;
  createdAt?: string;
}

export interface CreateUpiPaymentPayload {
  phoneNumber: string;
  utr: string;
  items: UpiPaymentItem[];
  subtotal: number;
  gst: number;
  total: number;
  paymentMethod: string;
  discount: number;
  offerCode: string;
}

export interface PhonePeCreatePayload {
  phoneNumber: string;
  items: UpiPaymentItem[];
  subtotal: number;
  gst: number;
  total: number;
  discount: number;
  offerCode: string;
}

export interface PhonePeCreateResult {
  paymentId: string;
  merchantOrderId: string;
  redirectUrl: string;
}

export interface PhonePeStatusResult {
  status: "pending" | "approved" | "rejected";
  transactionId?: string;
  utr?: string;
  amount?: number;
  note?: string;
}

export interface PhonePeConfig {
  configured: boolean;
  environment: string;
}

export const PHONEPE_ORDER_STORAGE_KEY = "smartmart_phonepe_order";

export interface RecommendedProduct {
  barcode: string;
  name: string;
  price: number;
  stock: number;
  category?: string;
  lastQuantity?: number;
  lastBought?: string | null;
}

export interface RecommendedOffer {
  id: string;
  code: string;
  description: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minPurchase: number;
  maxDiscount?: number;
  validUntil: string;
}

export interface RecommendationResult {
  phoneNumber: string;
  hasHistory: boolean;
  buyAgain: RecommendedProduct[];
  suggested: RecommendedProduct[];
  offers: RecommendedOffer[];
}

export interface ChatbotResponse {
  reply: string;
  source: "gemini" | "rules" | string;
}

export interface TransactionPayload {
  phoneNumber: string;
  items: TransactionItemPayload[];
  subtotal: number;
  gst: number;
  total: number;
  paymentMethod: string;
  utrNumber?: string;
  discount: number;
  offerCode: string;
  date: string;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
      ...options,
    });
  } catch {
    throw new Error(`Cannot reach the server at ${API_BASE}. Make sure the backend is running.`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { message?: string }).message || "Request failed");
  }
  return data as T;
}

export const api = {
  adminExists: (phoneNumber: string) =>
    request<{ exists: boolean }>(`/admin/exists/${encodeURIComponent(phoneNumber)}`),
  adminSetup: (phoneNumber: string, password: string) =>
    request<{ ok: boolean }>("/admin/setup", { method: "POST", body: JSON.stringify({ phoneNumber, password }) }),
  adminLogin: (phoneNumber: string, password: string) =>
    request<{ ok: boolean }>("/admin/login", { method: "POST", body: JSON.stringify({ phoneNumber, password }) }),
  adminChangePassword: (phoneNumber: string, newPassword: string) =>
    request<{ ok: boolean }>("/admin/change-password", { method: "POST", body: JSON.stringify({ phoneNumber, newPassword }) }),

  getTransactions: () => request<any[]>("/transactions"),
  createTransaction: (payload: TransactionPayload) =>
    request<any>("/transactions", { method: "POST", body: JSON.stringify(payload) }),

  createUpiPayment: (payload: CreateUpiPaymentPayload) =>
    request<{ _id: string; status: UpiPaymentRecord["status"]; utr: string; amount: number; payee: string }>(
      "/payments/upi",
      { method: "POST", body: JSON.stringify(payload) }
    ),
  getUpiPayment: (id: string) => request<UpiPaymentRecord>(`/payments/upi/${id}`),
  getUpiPayments: (status?: UpiPaymentRecord["status"]) =>
    request<UpiPaymentRecord[]>(`/payments/upi${status ? `?status=${status}` : ""}`),
  approveUpiPayment: (id: string) =>
    request<UpiPaymentRecord>(`/payments/upi/${id}/approve`, { method: "POST" }),
  rejectUpiPayment: (id: string, note?: string) =>
    request<UpiPaymentRecord>(`/payments/upi/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ note }),
    }),

  getPhonePeConfig: () => request<PhonePeConfig>("/payments/phonepe/config"),
  createPhonePePayment: (payload: PhonePeCreatePayload) =>
    request<PhonePeCreateResult>("/payments/phonepe/create", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getPhonePeStatus: (merchantOrderId: string) =>
    request<PhonePeStatusResult>(
      `/payments/phonepe/status/${encodeURIComponent(merchantOrderId)}`
    ),

  getProducts: () => request<ApiProduct[]>("/products"),
  getProductByBarcode: (barcode: string) =>
    request<ApiProduct>(`/products/${encodeURIComponent(barcode)}`),
  autoDetectProduct: (barcode: string) =>
    request<ApiProduct & { autoDetected: boolean; created: boolean }>("/products/auto-detect", {
      method: "POST",
      body: JSON.stringify({ barcode }),
    }),
  scanAiProduct: (barcode: string, base64Image: string) =>
    request<ApiProduct & { autoDetected: boolean; created: boolean; source: string }>("/scan-ai", {
      method: "POST",
      body: JSON.stringify({ barcode, base64Image }),
    }),
  createProduct: (payload: ApiProduct) =>
    request<ApiProduct>("/products", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (barcode: string, payload: Partial<ApiProduct>) =>
    request<ApiProduct>(`/products/${encodeURIComponent(barcode)}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteProduct: (barcode: string) =>
    request<{ ok: boolean }>(`/products/${encodeURIComponent(barcode)}`, { method: "DELETE" }),

  getOffers: () => request<any[]>("/offers"),
  createOffer: (payload: any) => request<any>("/offers", { method: "POST", body: JSON.stringify(payload) }),
  updateOffer: (id: string, payload: any) =>
    request<any>(`/offers/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteOffer: (id: string) => request<any>(`/offers/${id}`, { method: "DELETE" }),

  getRecommendations: (phoneNumber: string) =>
    request<RecommendationResult>(`/recommendations/${encodeURIComponent(phoneNumber)}`),
  chat: (message: string, phoneNumber?: string) =>
    request<ChatbotResponse>("/chatbot", {
      method: "POST",
      body: JSON.stringify({ message, phoneNumber: phoneNumber || "" }),
    }),
};
