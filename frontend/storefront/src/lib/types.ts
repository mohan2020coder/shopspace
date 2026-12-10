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

export interface RegisterInput {
  email: string;
  password: string;
  password_confirm: string;
  first_name?: string;
  last_name?: string;
}

export interface UpdateProfileInput {
  first_name?: string;
  last_name?: string;
  full_name?: string;
  phone?: string;
  avatar_url?: string;
}

export interface PasswordResetConfirmInput {
  uid: string;
  token: string;
  new_password: string;
  new_password_confirm: string;
}

export type ProductStatus = "draft" | "active" | "archived";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock" | "backorder";

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  parent: string | null;
  is_active: boolean;
  ordering: number;
  children_count: number;
  created_at: string;
  updated_at: string;
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  description: string;
  logo_url: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: number;
  image_url: string;
  alt_text: string;
  is_primary: boolean;
  ordering: number;
}

export interface PromotionSummary {
  id: number;
  name: string;
  discount_type: "percentage" | "fixed";
  value: string;
  ends_at: string | null;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: string;
  compare_at_price: string | null;
  effective_price: string;
  discount_amount: string;
  discount_percent: number;
  promotion: PromotionSummary | null;
  currency: string;
  status: ProductStatus;
  is_featured: boolean;
  category: Pick<Category, "id" | "name" | "slug">;
  brand: Pick<Brand, "id" | "name" | "slug"> | null;
  seller_email: string;
  primary_image: ProductImage | null;
  stock_status: StockStatus;
  available_quantity: number;
  created_at: string;
  short_description?: string;
  description?: string;
  images?: ProductImage[];
  seller?: {
    id: number;
    email: string;
    store_name?: string | null;
    store_slug?: string | null;
  };
  updated_at?: string;
}

export interface CartLine {
  id: number;
  product: Product;
  quantity: number;
  unit_price: string;
  line_subtotal: string;
  discount_amount: string;
  line_total: string;
  created_at: string;
  updated_at: string;
}

export interface CartTotal {
  currency: string;
  subtotal: string;
  discount: string;
  total: string;
}

export interface CartCoupon {
  id: number;
  code: string;
  description: string;
  discount_type: "percentage" | "fixed";
  value: string;
  currency: string;
  min_order_amount: string;
  max_discount_amount: string | null;
  discount_amount: string;
  applied: boolean;
}

export interface Cart {
  id: number;
  items: CartLine[];
  item_count: number;
  distinct_item_count: number;
  totals: CartTotal[];
  coupon: CartCoupon | null;
  coupon_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface WishlistItem {
  id: number;
  product: Product;
  created_at: string;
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
  status: string;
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

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
