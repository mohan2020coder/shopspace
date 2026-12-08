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
