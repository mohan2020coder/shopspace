import { tokenStore } from "./token-store";
import type {
  AuthSuccess,
  BrandOption,
  CategoryOption,
  Inventory,
  InventoryAdjustment,
  InventoryUpdate,
  LoginInput,
  OrderStatus,
  Paginated,
  Product,
  ProductInput,
  SellerAnalytics,
  SellerOrder,
  SellerProfile,
  SellerStoreInput,
  User,
} from "./types";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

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

function unwrapList<T>(data: T[] | Paginated<T>): T[] {
  return Array.isArray(data) ? data : data.results;
}

export const authApi = {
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
        await apiRequest("/api/auth/logout/", { method: "POST", body: { refresh } });
      } catch {
        // ignore
      }
    }
    tokenStore.clear();
  },
  async profile(): Promise<User> {
    return apiRequest<User>("/api/auth/profile/");
  },
};

export interface HealthPayload {
  status: string;
  services: Record<string, string>;
}

export async function fetchHealth(): Promise<HealthPayload> {
  return apiRequest<HealthPayload>("/api/health/", {}, { auth: false });
}

export const sellersApi = {
  async me(): Promise<SellerProfile> {
    return apiRequest<SellerProfile>("/api/sellers/me/");
  },
  async updateMe(input: Partial<SellerStoreInput>): Promise<SellerProfile> {
    return apiRequest<SellerProfile>("/api/sellers/me/", {
      method: "PATCH",
      body: input,
    });
  },
};

export const catalogApi = {
  async listMine(): Promise<Paginated<Product>> {
    return apiRequest<Paginated<Product>>(
      "/api/products/?mine=true&page_size=100&ordering=-created_at",
    );
  },
  async getProduct(slug: string): Promise<Product> {
    return apiRequest<Product>(`/api/products/${slug}/`);
  },
  async createProduct(input: ProductInput): Promise<Product> {
    return apiRequest<Product>("/api/products/", {
      method: "POST",
      body: input,
    });
  },
  async updateProduct(slug: string, input: ProductInput): Promise<Product> {
    return apiRequest<Product>(`/api/products/${slug}/`, {
      method: "PATCH",
      body: input,
    });
  },
  async deleteProduct(slug: string): Promise<void> {
    await apiRequest(`/api/products/${slug}/`, { method: "DELETE" });
  },
  async categories(): Promise<CategoryOption[]> {
    return apiRequest<CategoryOption[]>("/api/categories/", {}, { auth: false });
  },
  async brands(): Promise<BrandOption[]> {
    return apiRequest<BrandOption[]>("/api/brands/", {}, { auth: false });
  },
};

export interface SellerOrderListParams {
  q?: string;
  status?: OrderStatus;
  page?: number;
  page_size?: number;
}

export const ordersApi = {
  async list(
    params: SellerOrderListParams = {},
  ): Promise<Paginated<SellerOrder>> {
    const search = new URLSearchParams();
    if (params.q?.trim()) search.set("q", params.q.trim());
    if (params.status) search.set("status", params.status);
    search.set("page", String(params.page ?? 1));
    search.set("page_size", String(params.page_size ?? 20));
    search.set("ordering", "-placed_at");
    return apiRequest<Paginated<SellerOrder>>(
      `/api/seller/orders/?${search.toString()}`,
    );
  },
  async get(number: string): Promise<SellerOrder> {
    return apiRequest<SellerOrder>(
      `/api/seller/orders/${encodeURIComponent(number)}/`,
    );
  },
  async setStatus(number: string, payload: OrderStatus | {status: OrderStatus; carrier?: string; tracking_number?: string; tracking_url?: string; estimated_delivery_date?: string|null; description?: string; location?: string;}): Promise<SellerOrder> {
    const body = typeof payload === "string" ? { status: payload } : payload;
    return apiRequest<SellerOrder>(
      `/api/seller/orders/${encodeURIComponent(number)}/status/`,
      { method: "POST", body },
    );
  },
  async updateShipment(number: string, payload: Record<string, unknown>): Promise<SellerOrder> {
    return apiRequest<SellerOrder>(
      `/api/seller/orders/${encodeURIComponent(number)}/shipment/`,
      { method: "PATCH", body: payload },
    );
  },
};

export const inventoryApi = {
  async list(): Promise<Inventory[]> {
    return apiRequest<Inventory[]>("/api/inventory/?ordering=product__name");
  },
  async update(slug: string, input: InventoryUpdate): Promise<Inventory> {
    return apiRequest<Inventory>(`/api/inventory/${slug}/`, {
      method: "PATCH",
      body: input,
    });
  },
  async adjust(slug: string, input: InventoryAdjustment): Promise<Inventory> {
    return apiRequest<Inventory>(`/api/inventory/${slug}/adjust/`, {
      method: "POST",
      body: input,
    });
  },
};

export const returnsApi = {
  async list(params: { q?: string; status?: string; page?: number; page_size?: number } = {}): Promise<Paginated<import("./types").ReturnRequest>> {
    const search = new URLSearchParams();
    if (params.q?.trim()) search.set("q", params.q.trim());
    if (params.status) search.set("status", params.status);
    search.set("page", String(params.page ?? 1));
    search.set("page_size", String(params.page_size ?? 20));
    return apiRequest<Paginated<import("./types").ReturnRequest>>(`/api/seller/returns/?${search.toString()}`);
  },
  async setStatus(id: number, payload: { status: string; admin_note?: string }): Promise<import("./types").ReturnRequest> {
    return apiRequest<import("./types").ReturnRequest>(`/api/seller/returns/${id}/status/`, { method: "POST", body: payload });
  },
};

export const commissionsApi = {
  async list(): Promise<import("./types").CommissionRecord[]> {
    const data = await apiRequest<import("./types").CommissionRecord[] | Paginated<import("./types").CommissionRecord>>("/api/seller/commissions/?page_size=100");
    return unwrapList(data);
  },
  summary: () => apiRequest<import("./types").CommissionSummary>("/api/seller/commissions/summary/"),
  async settlements(): Promise<import("./types").Settlement[]> {
    const data = await apiRequest<import("./types").Settlement[] | Paginated<import("./types").Settlement>>("/api/seller/settlements/?page_size=100");
    return unwrapList(data);
  },
};

async function downloadFile(path: string, fallbackName: string): Promise<void> {
  let response = await perform(path, {}, tokenStore.getAccess());
  if (response.status === 401 && tokenStore.getRefresh()) {
    const newAccess = await refreshAccessToken();
    if (newAccess) response = await perform(path, {}, newAccess);
  }
  if (!response.ok) {
    const contentType = response.headers.get("content-type") ?? "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();
    if (response.status === 401) tokenStore.clear();
    throw new ApiError(response.status, data);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/i);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = match?.[1] ?? fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const analyticsApi = {
  async get(days = 30): Promise<SellerAnalytics> {
    return apiRequest<SellerAnalytics>(`/api/seller/analytics/?days=${days}`);
  },
  async exportReport(days = 30, format: "csv" | "xlsx" | "pdf" = "csv"): Promise<void> {
    await downloadFile(
      `/api/seller/analytics/export/?days=${days}&format=${format}`,
      `shopsphere-seller-analytics-${days}d.${format}`,
    );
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
