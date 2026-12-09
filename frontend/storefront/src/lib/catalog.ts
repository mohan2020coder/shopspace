import type {
  Brand,
  Category,
  Paginated,
  Product,
  SellerProfile,
} from "./types";

const SERVER_API_BASE_URL =
  process.env.API_INTERNAL_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  "http://localhost:8000";

export class CatalogRequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "CatalogRequestError";
    this.status = status;
  }
}

export type QueryValue = string | number | boolean | null | undefined;

function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

async function request<T>(
  path: string,
  { revalidate = 60 }: { revalidate?: number } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${SERVER_API_BASE_URL}${path}`, {
      next: { revalidate },
    });
  } catch {
    throw new CatalogRequestError(
      0,
      "The store is temporarily unavailable. Please try again shortly.",
    );
  }

  if (!response.ok) {
    throw new CatalogRequestError(
      response.status,
      response.status === 404
        ? "Not found."
        : "The store is temporarily unavailable. Please try again shortly.",
    );
  }
  return (await response.json()) as T;
}

export interface ProductQuery {
  q?: string;
  category?: string;
  brand?: string;
  min_price?: string;
  max_price?: string;
  ordering?: string;
  featured?: boolean;
  seller?: number;
  page?: number;
  page_size?: number;
}

export function productQueryString(query: ProductQuery): string {
  return buildQuery({
    q: query.q,
    category: query.category,
    brand: query.brand,
    min_price: query.min_price,
    max_price: query.max_price,
    ordering: query.ordering,
    featured: query.featured ? "true" : undefined,
    seller: query.seller,
    page: query.page,
    page_size: query.page_size,
  });
}

export function getProducts(
  query: ProductQuery = {},
): Promise<Paginated<Product>> {
  return request<Paginated<Product>>(`/api/products/${productQueryString(query)}`);
}

export async function getProduct(slug: string): Promise<Product | null> {
  try {
    return await request<Product>(`/api/products/${encodeURIComponent(slug)}/`);
  } catch (error) {
    if (error instanceof CatalogRequestError && error.status === 404) return null;
    throw error;
  }
}

export function getCategories(): Promise<Category[]> {
  return request<Category[]>("/api/categories/");
}

export function getBrands(): Promise<Brand[]> {
  return request<Brand[]>("/api/brands/");
}

export function getSellers(): Promise<SellerProfile[]> {
  return request<SellerProfile[]>("/api/sellers/");
}

export async function getSeller(slug: string): Promise<SellerProfile | null> {
  try {
    return await request<SellerProfile>(
      `/api/sellers/${encodeURIComponent(slug)}/`,
    );
  } catch (error) {
    if (error instanceof CatalogRequestError && error.status === 404) return null;
    throw error;
  }
}

export function getFeaturedProducts(limit = 8): Promise<Paginated<Product>> {
  return getProducts({ featured: true, ordering: "-created_at", page_size: limit });
}

export function getSellerProducts(
  sellerId: number,
  limit = 100,
): Promise<Paginated<Product>> {
  return getProducts({ seller: sellerId, ordering: "-created_at", page_size: limit });
}
