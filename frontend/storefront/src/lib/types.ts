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
