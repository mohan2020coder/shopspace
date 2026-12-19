import { tokenStore } from "./token-store";
import type {
  AdminAnalytics,
  AdminOrder,
  AdminPayment,
  AdminProduct,
  AuthSuccess,
  BrandOption,
  CategoryOption,
  Coupon,
  CouponInput,
  Inventory,
  InventoryAdjustment,
  InventoryUpdate,
  LoginInput,
  OrderStatus,
  Paginated,
  PaymentAttemptStatus,
  ProductStatus,
  Promotion,
  PromotionInput,
  SellerProfile,
  SellerStatus,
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
  async list(): Promise<SellerProfile[]> {
    return apiRequest<SellerProfile[]>("/api/sellers/");
  },
  async setStatus(slug: string, status: SellerStatus): Promise<SellerProfile> {
    return apiRequest<SellerProfile>(`/api/sellers/${slug}/manage/`, {
      method: "PATCH",
      body: { status },
    });
  },
  async update(slug: string, body: Partial<Pick<SellerProfile, 'status' | 'commission_rate'>>): Promise<SellerProfile> {
    return apiRequest<SellerProfile>(`/api/sellers/${slug}/manage/`, { method: 'PATCH', body });
  },
};

export interface ProductListParams {
  q?: string;
  featured?: boolean;
  status?: ProductStatus;
  page?: number;
  page_size?: number;
}

export const productsApi = {
  async get(slug: string): Promise<any> {
    return apiRequest<any>(`/api/products/${slug}/`);
  },
  async list(params: ProductListParams = {}): Promise<Paginated<AdminProduct>> {
    const search = new URLSearchParams();
    if (params.q?.trim()) search.set("q", params.q.trim());
    if (params.featured !== undefined) {
      search.set("featured", String(params.featured));
    }
    if (params.status) search.set("status", params.status);
    search.set("page", String(params.page ?? 1));
    search.set("page_size", String(params.page_size ?? 20));
    search.set("ordering", "name");
    return apiRequest<Paginated<AdminProduct>>(
      `/api/products/?${search.toString()}`,
    );
  },
  async setFeatured(slug: string, isFeatured: boolean): Promise<AdminProduct> {
    return apiRequest<AdminProduct>(`/api/products/${slug}/`, {
      method: "PATCH",
      body: { is_featured: isFeatured },
    });
  },
  async update(slug: string, body: Record<string, unknown>): Promise<AdminProduct> {
    return apiRequest<AdminProduct>(`/api/products/${slug}/`, { method: 'PATCH', body });
  },
  async remove(slug: string): Promise<void> {
    await apiRequest<void>(`/api/products/${slug}/`, { method: 'DELETE' });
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

export const catalogOptionsApi = {
  async categories(): Promise<CategoryOption[]> {
    return apiRequest<CategoryOption[]>("/api/categories/");
  },
  async brands(): Promise<BrandOption[]> {
    return apiRequest<BrandOption[]>("/api/brands/");
  },
  async products(): Promise<Paginated<AdminProduct>> {
    return productsApi.list({ page_size: 100 });
  },
};

export const brandsApi = {
  async list(): Promise<import('./types').BrandOption[]> { return unwrapList(await apiRequest<import('./types').BrandOption[] | Paginated<import('./types').BrandOption>>('/api/brands/')); },
  async create(body: import('./types').BrandInput): Promise<import('./types').BrandOption> { return apiRequest('/api/brands/', { method: 'POST', body }); },
  async update(slug: string, body: Partial<import('./types').BrandInput>): Promise<import('./types').BrandOption> { return apiRequest(`/api/brands/${slug}/`, { method: 'PATCH', body }); },
  async remove(slug: string): Promise<void> { await apiRequest<void>(`/api/brands/${slug}/`, { method: 'DELETE' }); },
};

export const categoriesApi = {
  async list(): Promise<CategoryOption[]> {
    return unwrapList(await apiRequest<CategoryOption[] | Paginated<CategoryOption>>('/api/categories/'));
  },
  async create(body: import('./types').CategoryInput): Promise<CategoryOption> {
    const { parent_slug, ...rest } = body as any;
    return apiRequest<CategoryOption>('/api/categories/', { method: 'POST', body: { ...rest, parent: parent_slug ?? null } });
  },
  async update(slug: string, body: Partial<import('./types').CategoryInput>): Promise<CategoryOption> {
    const { parent_slug, ...rest } = body as any;
    const payload: any = { ...rest };
    if (parent_slug !== undefined) payload.parent = parent_slug;
    return apiRequest<CategoryOption>(`/api/categories/${slug}/`, { method: 'PATCH', body: payload });
  },
  async remove(slug: string): Promise<void> {
    await apiRequest<void>(`/api/categories/${slug}/`, { method: 'DELETE' });
  },
};

export const promotionsApi = {
  async list(): Promise<Promotion[]> {
    return apiRequest<Promotion[]>("/api/promotions/");
  },
  async create(input: PromotionInput): Promise<Promotion> {
    return apiRequest<Promotion>("/api/promotions/", {
      method: "POST",
      body: input,
    });
  },
  async update(slug: string, input: PromotionInput): Promise<Promotion> {
    return apiRequest<Promotion>(`/api/promotions/${slug}/`, {
      method: "PATCH",
      body: input,
    });
  },
  async remove(slug: string): Promise<void> {
    return apiRequest<void>(`/api/promotions/${slug}/`, {
      method: "DELETE",
    });
  },
};

export interface OrderListParams {
  q?: string;
  status?: OrderStatus;
  page?: number;
  page_size?: number;
}

export const ordersApi = {
  async list(params: OrderListParams = {}): Promise<Paginated<AdminOrder>> {
    const search = new URLSearchParams();
    if (params.q?.trim()) search.set("q", params.q.trim());
    if (params.status) search.set("status", params.status);
    search.set("page", String(params.page ?? 1));
    search.set("page_size", String(params.page_size ?? 20));
    search.set("ordering", "-placed_at");
    return apiRequest<Paginated<AdminOrder>>(
      `/api/admin/orders/?${search.toString()}`,
    );
  },
  async get(number: string): Promise<AdminOrder> {
    return apiRequest<AdminOrder>(
      `/api/admin/orders/${encodeURIComponent(number)}/`,
    );
  },
  async setStatus(number: string, payload: OrderStatus | {status: OrderStatus; carrier?: string; tracking_number?: string; tracking_url?: string; estimated_delivery_date?: string|null; description?: string; location?: string;}): Promise<AdminOrder> {
    const body = typeof payload === "string" ? { status: payload } : payload;
    return apiRequest<AdminOrder>(
      `/api/admin/orders/${encodeURIComponent(number)}/status/`,
      { method: "POST", body },
    );
  },
  async updateShipment(number: string, payload: Record<string, unknown>): Promise<AdminOrder> {
    return apiRequest<AdminOrder>(
      `/api/admin/orders/${encodeURIComponent(number)}/shipment/`,
      { method: "PATCH", body: payload },
    );
  },
};

export interface PaymentListParams {
  q?: string;
  status?: PaymentAttemptStatus;
  provider?: string;
  page?: number;
  page_size?: number;
}

export const paymentsApi = {
  async list(
    params: PaymentListParams = {},
  ): Promise<Paginated<AdminPayment>> {
    const search = new URLSearchParams();
    if (params.q?.trim()) search.set("q", params.q.trim());
    if (params.status) search.set("status", params.status);
    if (params.provider) search.set("provider", params.provider);
    search.set("page", String(params.page ?? 1));
    search.set("page_size", String(params.page_size ?? 20));
    search.set("ordering", "-created_at");
    return apiRequest<Paginated<AdminPayment>>(
      `/api/admin/payments/?${search.toString()}`,
    );
  },
  async get(reference: string): Promise<AdminPayment> {
    return apiRequest<AdminPayment>(
      `/api/admin/payments/${encodeURIComponent(reference)}/`,
    );
  },
};

export const couponsApi = {
  async list(): Promise<Coupon[]> {
    return apiRequest<Coupon[]>("/api/coupons/");
  },
  async create(input: CouponInput): Promise<Coupon> {
    return apiRequest<Coupon>("/api/coupons/", {
      method: "POST",
      body: input,
    });
  },
  async update(id: number, input: CouponInput): Promise<Coupon> {
    return apiRequest<Coupon>(`/api/coupons/${id}/`, {
      method: "PATCH",
      body: input,
    });
  },
  async remove(id: number): Promise<void> {
    return apiRequest<void>(`/api/coupons/${id}/`, {
      method: "DELETE",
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
    return apiRequest<Paginated<import("./types").ReturnRequest>>(`/api/admin/returns/?${search.toString()}`);
  },
  async setStatus(id: number, payload: { status: string; admin_note?: string }): Promise<import("./types").ReturnRequest> {
    return apiRequest<import("./types").ReturnRequest>(`/api/admin/returns/${id}/status/`, { method: "POST", body: payload });
  },
};

export const commissionsApi = {
  async list(): Promise<import("./types").CommissionRecord[]> {
    const data = await apiRequest<import("./types").CommissionRecord[] | Paginated<import("./types").CommissionRecord>>("/api/admin/commissions/?page_size=100");
    return unwrapList(data);
  },
  summary: () => apiRequest<import("./types").AdminCommissionSummary>("/api/admin/commissions/summary/"),
  async settlements(): Promise<import("./types").Settlement[]> {
    const data = await apiRequest<import("./types").Settlement[] | Paginated<import("./types").Settlement>>("/api/admin/settlements/?page_size=100");
    return unwrapList(data);
  },
  createSettlement: (seller_id: number) => apiRequest<import("./types").Settlement>("/api/admin/settlements/", { method: "POST", body: { seller_id } }),
  paySettlement: (id: number, note = "") => apiRequest<import("./types").Settlement>(`/api/admin/settlements/${id}/pay/`, { method: "POST", body: { note } }),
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
  async get(days = 30): Promise<AdminAnalytics> {
    return apiRequest<AdminAnalytics>(`/api/admin/analytics/?days=${days}`);
  },
  async exportReport(days = 30, format: "csv" | "xlsx" | "pdf" = "csv"): Promise<void> {
    await downloadFile(
      `/api/admin/analytics/export/?days=${days}&format=${format}`,
      `shopsphere-admin-analytics-${days}d.${format}`,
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
