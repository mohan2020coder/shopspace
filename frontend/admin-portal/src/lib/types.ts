export type Role = "customer" | "seller" | "admin";

export interface Profile {
  full_name: string;
  phone: string;
  avatar_url: string;
}

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: Role;
  is_email_verified: boolean;
  date_joined: string;
  profile: Profile | null;
}

export interface AuthSuccess {
  access: string;
  refresh: string;
  user: User;
}

export interface LoginInput {
  email: string;
  password: string;
}

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock" | "backorder";

export interface InventoryProductSummary {
  id: number;
  name: string;
  slug: string;
  sku: string;
  seller_email: string;
  category: string;
}

export interface Inventory {
  id: number;
  product: InventoryProductSummary;
  quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  low_stock_threshold: number;
  track_inventory: boolean;
  allow_backorder: boolean;
  stock_status: StockStatus;
  created_at: string;
  updated_at: string;
}

export interface InventoryUpdate {
  quantity?: number;
  low_stock_threshold?: number;
  track_inventory?: boolean;
  allow_backorder?: boolean;
  note?: string;
}

export interface InventoryAdjustment {
  quantity_delta: number;
  reason?: string;
}

export type SellerStatus = "pending" | "approved" | "suspended" | "rejected";

export type ProductStatus = "draft" | "active" | "archived";

export interface AdminProduct {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: string;
  compare_at_price: string | null;
  currency: string;
  status: ProductStatus;
  is_featured: boolean;
  category: { id: number; name: string; slug: string };
  brand: { id: number; name: string; slug: string } | null;
  seller_email: string;
  primary_image: { image_url: string; alt_text: string } | null;
  stock_status: StockStatus;
  available_quantity: number;
  created_at: string;
}

export type DiscountType = "percentage" | "fixed";
export type PromotionScope = "all" | "product" | "category" | "brand" | "seller";

export interface Promotion {
  id: number;
  name: string;
  slug: string;
  description: string;
  discount_type: DiscountType;
  value: string;
  scope: PromotionScope;
  product: number | null;
  category: number | null;
  brand: number | null;
  seller: number | null;
  target_label: string;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  priority: number;
  created_at: string;
  updated_at: string;
}

export interface PromotionInput {
  name: string;
  description: string;
  discount_type: DiscountType;
  value: string;
  scope: PromotionScope;
  product: number | null;
  category: number | null;
  brand: number | null;
  seller: number | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  priority: number;
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discount_type: DiscountType;
  value: string;
  currency: string;
  min_order_amount: string;
  max_discount_amount: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CouponInput {
  code: string;
  description: string;
  discount_type: DiscountType;
  value: string;
  currency: string;
  min_order_amount: string;
  max_discount_amount: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
}

export interface CategoryOption {
  id: number;
  name: string;
  slug: string;
}

export interface BrandOption {
  id: number;
  name: string;
  slug: string;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface SellerProfile {
  id: number;
  store_name: string;
  slug: string;
  tagline: string;
  description: string;
  logo_url: string;
  support_email: string;
  phone: string;
  status: SellerStatus;
  approved_at: string | null;
  products_count: number;
  user: {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
  };
  created_at: string;
  updated_at: string;
}
