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

export type SellerStatus = "pending" | "approved" | "suspended" | "rejected";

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

export interface SellerStoreInput {
  store_name: string;
  slug: string;
  tagline: string;
  description: string;
  logo_url: string;
  support_email: string;
  phone: string;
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

export type ProductStatus = "draft" | "active" | "archived";

export interface ProductImage {
  id: number;
  image_url: string;
  alt_text: string;
  is_primary: boolean;
  ordering: number;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  price: string;
  compare_at_price: string | null;
  currency: string;
  status: ProductStatus;
  is_featured: boolean;
  category: CategoryOption;
  brand: BrandOption | null;
  seller_email: string;
  primary_image: ProductImage | null;
  created_at: string;
  short_description?: string;
  description?: string;
  images?: ProductImage[];
  seller?: { id: number; email: string };
  updated_at?: string;
}

export interface ProductInput {
  name: string;
  sku: string;
  category: string;
  brand: string | null;
  short_description: string;
  description: string;
  price: string;
  compare_at_price: string | null;
  currency: string;
  status: ProductStatus;
  is_featured: boolean;
  images: {
    image_url: string;
    alt_text?: string;
    is_primary?: boolean;
    ordering?: number;
  }[];
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
