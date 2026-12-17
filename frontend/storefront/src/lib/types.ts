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
  rating_average: number | null;
  rating_count: number;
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
  shipping: string;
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

export interface ShippingMethod {
  id: number;
  name: string;
  code: string;
  description: string;
  rate: string;
  currency: string;
  free_shipping_threshold: string | null;
  estimated_days_min: number;
  estimated_days_max: number;
  estimated_delivery_label: string;
  shipping_total?: string;
  selected?: boolean;
}

export interface ShippingQuote {
  currency: string;
  subtotal: string;
  selected_code: string;
  shipping_total: string;
  methods: ShippingMethod[];
}

export interface Cart {
  id: number;
  items: CartLine[];
  item_count: number;
  distinct_item_count: number;
  totals: CartTotal[];
  coupon: CartCoupon | null;
  coupon_message: string | null;
  shipping_method: ShippingMethod | null;
  shipping_message: string | null;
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

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export type PaymentStatus =
  | "unpaid"
  | "pending"
  | "paid"
  | "failed"
  | "refunded";

export interface OrderItem {
  id: number;
  product: number | null;
  seller: number | null;
  product_name: string;
  product_slug: string;
  sku: string;
  seller_name: string;
  image_url: string;
  currency: string;
  base_unit_price: string;
  unit_price: string;
  quantity: number;
  line_subtotal: string;
  discount_amount: string;
  line_total: string;
  promotion_name: string;
}

export interface OrderCustomer {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
}

export interface ShipmentEvent {
  id: number;
  status: string;
  description: string;
  location: string;
  occurred_at: string;
  created_by_email: string;
}

export interface Shipment {
  carrier: string;
  tracking_number: string;
  tracking_url: string;
  status: string;
  status_label: string;
  estimated_delivery_date: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  events: ShipmentEvent[];
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: number;
  number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  customer: OrderCustomer;
  currency: string;
  subtotal: string;
  discount_total: string;
  coupon_code: string;
  coupon_discount: string;
  shipping_total: string;
  shipping_method_code?: string;
  shipping_method_name?: string;
  shipping_rate?: string;
  total: string;
  shipping_name: string;
  shipping_phone: string;
  shipping_address1: string;
  shipping_address2: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postal_code: string;
  shipping_country: string;
  customer_note: string;
  items: OrderItem[];
  item_count: number;
  shipment: Shipment | null;
  latest_return?: {
    id: number;
    status: string;
    reason: string;
    refund_amount: string;
    currency: string;
    requested_at: string;
    refunded_at: string | null;
  } | null;
  placed_at: string;
  paid_at: string | null;
  updated_at: string;
  delivered_at?: string | null;
  cancelled_at: string | null;
  cancellation_reason: string;
}

export interface PaymentCheckout {
  provider?: string;
  reference?: string;
  mode?: string;
  [key: string]: unknown;
}

export interface Payment {
  reference: string;
  order_number: string;
  provider: string;
  provider_order_id: string;
  provider_payment_id: string;
  amount: string;
  currency: string;
  status: "created" | "paid" | "failed" | "cancelled" | "refunded";
  method: string;
  failure_code: string;
  failure_message: string;
  checkout: PaymentCheckout;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
  failed_at: string | null;
  cancelled_at: string | null;
}

export interface CheckoutInput {
  shipping_name: string;
  shipping_phone: string;
  shipping_address1: string;
  shipping_address2?: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postal_code: string;
  shipping_country?: string;
  customer_note?: string;
}
export interface ReturnRequest {
  id: number;
  order_number: string;
  status: "requested" | "approved" | "rejected" | "received" | "refunded" | "cancelled";
  reason: string;
  details: string;
  admin_note: string;
  refund_amount: string;
  currency: string;
  requested_at: string;
  resolved_at: string | null;
  refunded_at: string | null;
  customer_email: string;
  customer_name: string;
  created_at: string;
  updated_at: string;
}
export interface Review {
  id: number;
  product_slug: string;
  product_name: string;
  rating: number;
  title: string;
  comment: string;
  is_verified_purchase: boolean;
  is_approved: boolean;
  user_name: string;
  created_at: string;
  updated_at: string;
}

export interface ReviewListResponse {
  summary: { rating_average: number | null; rating_count: number };
  results: Review[];
}


export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}
