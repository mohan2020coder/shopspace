import { tokenStore } from "./token-store";
import type {
  AuthSuccess,
  Cart,
  ShippingQuote,
  CheckoutInput,
  LoginInput,
  Order,
  OrderStatus,
  Paginated,
  Payment,
  PasswordResetConfirmInput,
  RegisterInput,
  UpdateProfileInput,
  User,
  WishlistItem,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, data: unknown) {
    super(`Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export function apiErrorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (error instanceof ApiError) {
    const data = error.data;
    if (data && typeof data === "object") {
      if ("detail" in data) return String((data as Record<string, unknown>).detail);
      const first = Object.values(data as Record<string, unknown>)[0];
      if (Array.isArray(first)) return first.map(String).join(" ");
      if (typeof first === "string") return first;
    }
    return fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return null;

  if (!refreshing) {
    refreshing = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/token/refresh/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh }),
        });
        if (!response.ok) {
          tokenStore.clear();
          return null;
        }
        const data = (await response.json()) as { access: string; refresh?: string };
        tokenStore.set(data.access, data.refresh ?? refresh);
        return data.access;
      } catch {
        tokenStore.clear();
        return null;
      } finally {
        refreshing = null;
      }
    })();
  }

  return refreshing;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

async function perform(
  path: string,
  options: RequestOptions,
  token: string | null,
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  return fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
  { auth = true }: { auth?: boolean } = {},
): Promise<T> {
  let response = await perform(path, options, auth ? tokenStore.getAccess() : null);

  if (response.status === 401 && auth && tokenStore.getRefresh()) {
    const newAccess = await refreshAccessToken();
    if (newAccess) response = await perform(path, options, newAccess);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    if (response.status === 401) tokenStore.clear();
    throw new ApiError(response.status, data);
  }
  return data as T;
}

export const authApi = {
  async register(input: RegisterInput): Promise<AuthSuccess> {
    const data = await apiRequest<AuthSuccess>(
      "/api/auth/register/",
      { method: "POST", body: input },
      { auth: false },
    );
    tokenStore.set(data.access, data.refresh);
    return data;
  },
  async login(input: LoginInput): Promise<AuthSuccess> {
    const data = await apiRequest<AuthSuccess>(
      "/api/auth/login/",
      { method: "POST", body: input },
      { auth: false },
    );
    tokenStore.set(data.access, data.refresh);
    return data;
  },
  async logout(): Promise<void> {
    const refresh = tokenStore.getRefresh();
    if (refresh) {
      try {
        await apiRequest("/api/auth/logout/", {
          method: "POST",
          body: { refresh },
        });
      } catch {
        // Ignore revocation errors on logout; local tokens are cleared anyway.
      }
    }
    tokenStore.clear();
  },
  async profile(): Promise<User> {
    return apiRequest<User>("/api/auth/profile/");
  },
  async updateProfile(input: UpdateProfileInput): Promise<User> {
    return apiRequest<User>("/api/auth/profile/", { method: "PATCH", body: input });
  },
  async verifyEmail(token: string): Promise<{ detail: string }> {
    return apiRequest(
      "/api/auth/verify-email/",
      { method: "POST", body: { token } },
      { auth: false },
    );
  },
  async resendVerification(): Promise<{ detail: string }> {
    return apiRequest("/api/auth/resend-verification/", { method: "POST" });
  },
  async requestPasswordReset(email: string): Promise<{ detail: string }> {
    return apiRequest(
      "/api/auth/password-reset/",
      { method: "POST", body: { email } },
      { auth: false },
    );
  },
  async confirmPasswordReset(
    input: PasswordResetConfirmInput,
  ): Promise<{ detail: string }> {
    return apiRequest(
      "/api/auth/password-reset/confirm/",
      { method: "POST", body: input },
      { auth: false },
    );
  },
};

export const cartApi = {
  async get(): Promise<Cart> {
    return apiRequest<Cart>("/api/cart/");
  },
  async add(product: string, quantity = 1): Promise<Cart> {
    return apiRequest<Cart>("/api/cart/items/", {
      method: "POST",
      body: { product, quantity },
    });
  },
  async update(itemId: number, quantity: number): Promise<Cart> {
    return apiRequest<Cart>(`/api/cart/items/${itemId}/`, {
      method: "PATCH",
      body: { quantity },
    });
  },
  async remove(itemId: number): Promise<Cart> {
    return apiRequest<Cart>(`/api/cart/items/${itemId}/`, {
      method: "DELETE",
    });
  },
  async clear(): Promise<void> {
    return apiRequest<void>("/api/cart/", { method: "DELETE" });
  },
  async applyCoupon(code: string): Promise<Cart> {
    return apiRequest<Cart>("/api/cart/coupon/", {
      method: "POST",
      body: { code },
    });
  },
  async removeCoupon(): Promise<Cart> {
    return apiRequest<Cart>("/api/cart/coupon/", { method: "DELETE" });
  },
  async setShipping(code: string): Promise<Cart> {
    return apiRequest<Cart>("/api/cart/shipping/", {
      method: "POST",
      body: { code },
    });
  },
};

export const shippingApi = {
  async quote(params: { currency?: string; subtotal?: string; code?: string } = {}): Promise<ShippingQuote> {
    const search = new URLSearchParams();
    if (params.currency) search.set("currency", params.currency);
    if (params.subtotal) search.set("subtotal", params.subtotal);
    if (params.code) search.set("code", params.code);
    const q = search.toString();
    return apiRequest<ShippingQuote>(`/api/shipping/methods/quote/${q ? `?${q}` : ""}`, {}, { auth: false });
  },
};

export interface OrderListParams {
  status?: OrderStatus;
  page?: number;
  page_size?: number;
}

export const ordersApi = {
  async list(params: OrderListParams = {}): Promise<Paginated<Order>> {
    const search = new URLSearchParams();
    if (params.status) search.set("status", params.status);
    search.set("page", String(params.page ?? 1));
    search.set("page_size", String(params.page_size ?? 20));
    return apiRequest<Paginated<Order>>(`/api/orders/?${search.toString()}`);
  },
  async get(number: string): Promise<Order> {
    return apiRequest<Order>(`/api/orders/${encodeURIComponent(number)}/`);
  },
  async checkout(input: CheckoutInput): Promise<Order> {
    return apiRequest<Order>("/api/orders/checkout/", {
      method: "POST",
      body: input,
    });
  },
  async cancel(number: string, reason = ""): Promise<Order> {
    return apiRequest<Order>(
      `/api/orders/${encodeURIComponent(number)}/cancel/`,
      { method: "POST", body: { reason } },
    );
  },
};

export type SandboxOutcome = "success" | "failure";

export const paymentsApi = {
  async forOrder(orderNumber: string): Promise<Payment[]> {
    return apiRequest<Payment[]>(
      `/api/payments/orders/${encodeURIComponent(orderNumber)}/`,
    );
  },
  async create(orderNumber: string): Promise<Payment> {
    return apiRequest<Payment>(
      `/api/payments/orders/${encodeURIComponent(orderNumber)}/`,
      { method: "POST" },
    );
  },
  async get(reference: string): Promise<Payment> {
    return apiRequest<Payment>(
      `/api/payments/${encodeURIComponent(reference)}/`,
    );
  },
  async sandbox(reference: string, outcome: SandboxOutcome): Promise<Payment> {
    return apiRequest<Payment>(
      `/api/payments/${encodeURIComponent(reference)}/sandbox/`,
      { method: "POST", body: { outcome } },
    );
  },
};

export const wishlistApi = {
  async list(): Promise<WishlistItem[]> {
    return apiRequest<WishlistItem[]>("/api/wishlist/");
  },
  async add(product: string): Promise<WishlistItem> {
    return apiRequest<WishlistItem>("/api/wishlist/", {
      method: "POST",
      body: { product },
    });
  },
  async remove(product: string): Promise<void> {
    return apiRequest<void>(
      `/api/wishlist/${encodeURIComponent(product)}/`,
      { method: "DELETE" },
    );
  },
};

export const returnsApi = {
  async list(): Promise<Paginated<import("./types").ReturnRequest>> {
    return apiRequest<Paginated<import("./types").ReturnRequest>>("/api/returns/");
  },
  async create(input: { order_number: string; reason: string; details?: string }): Promise<import("./types").ReturnRequest> {
    return apiRequest<import("./types").ReturnRequest>("/api/returns/", { method: "POST", body: input });
  },
  async cancel(id: number): Promise<import("./types").ReturnRequest> {
    return apiRequest<import("./types").ReturnRequest>(`/api/returns/${id}/cancel/`, { method: "POST" });
  },
};

export const reviewsApi = {
  async list(productSlug: string): Promise<import("./types").ReviewListResponse> {
    return apiRequest<import("./types").ReviewListResponse>(`/api/products/${encodeURIComponent(productSlug)}/reviews/`, {}, { auth: false });
  },
  async create(productSlug: string, input: { rating: number; title?: string; comment?: string }): Promise<import("./types").Review> {
    return apiRequest<import("./types").Review>(`/api/products/${encodeURIComponent(productSlug)}/reviews/`, { method: "POST", body: input });
  },
};


export const notificationsApi = {
  async list(): Promise<{ unread_count: number; results: import("./types").NotificationItem[] }> {
    return apiRequest<{ unread_count: number; results: import("./types").NotificationItem[] }>("/api/notifications/");
  },
  async unreadCount(): Promise<{ unread_count: number }> {
    return apiRequest<{ unread_count: number }>("/api/notifications/unread-count/");
  },
  async markRead(id: number): Promise<import("./types").NotificationItem> {
    return apiRequest<import("./types").NotificationItem>(`/api/notifications/${id}/read/`, { method: "POST" });
  },
  async markAllRead(): Promise<{ updated: number }> {
    return apiRequest<{ updated: number }>("/api/notifications/read-all/", { method: "POST" });
  },
};
