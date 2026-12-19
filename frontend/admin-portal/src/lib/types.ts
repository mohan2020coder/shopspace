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

export type ProductStatus = "draft" | "pending" | "active" | "rejected" | "archived";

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
  commission_rate: string | null;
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
  description?: string;
  image_url?: string;
  parent?: string | { id:number; name:string; slug:string } | null;
  is_active?: boolean;
  ordering?: number;
  commission_rate?: string | null;
  children_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface CategoryInput {
  name: string;
  slug?: string;
  description?: string;
  image_url?: string;
  parent_slug?: string | null;
  is_active?: boolean;
  ordering?: number;
  commission_rate?: string | null;
}

export interface BrandOption {
  id: number;
  name: string;
  slug: string;
  description?: string;
  logo_url?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}
export interface BrandInput { name: string; slug?: string; description?: string; logo_url?: string; is_active?: boolean; }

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

export type PaymentAttemptStatus =
  | "created"
  | "paid"
  | "failed"
  | "cancelled"
  | "refunded";


export interface ShipmentEvent { id:number; status:string; description:string; location:string; occurred_at:string; created_by_email:string; }
export interface Shipment { carrier:string; tracking_number:string; tracking_url:string; status:string; status_label:string; estimated_delivery_date:string|null; shipped_at:string|null; delivered_at:string|null; events:ShipmentEvent[]; created_at:string; updated_at:string; }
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

export interface AdminOrder {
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
  shipping_method_name?: string;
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
  shipment?: Shipment | null;
  placed_at: string;
  paid_at: string | null;
  updated_at: string;
  cancelled_at: string | null;
  cancellation_reason: string;
}

export interface AdminPayment {
  reference: string;
  order_number: string;
  provider: string;
  provider_order_id: string;
  provider_payment_id: string;
  amount: string;
  currency: string;
  status: PaymentAttemptStatus;
  method: string;
  failure_code: string;
  failure_message: string;
  checkout: Record<string, unknown>;
  customer: OrderCustomer;
  order_status: OrderStatus;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
  failed_at: string | null;
  cancelled_at: string | null;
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
  commission_rate: string | null;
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

export type CommissionRecord = {
  id: number;
  order: number;
  order_number: string;
  order_item: number;
  product_name: string;
  seller: number;
  seller_name: string;
  currency: string;
  gross_amount: string;
  commission_rate: string;
  commission_amount: string;
  seller_earning: string;
  status: 'pending' | 'settled' | 'refunded';
  settlement: number | null;
  settlement_reference: string;
  created_at: string;
};

export type Settlement = {
  id: number;
  reference: string;
  seller: number;
  seller_name: string;
  status: 'pending' | 'paid' | 'cancelled';
  currency: string;
  gross_amount: string;
  commission_amount: string;
  seller_earning: string;
  note: string;
  created_at: string;
  paid_at: string | null;
};

export type CommissionCurrencyBucket = {
  currency: string;
  record_count: number;
  gross_amount: string;
  commission_amount: string;
  seller_earning: string;
};

export type CommissionSummary = {
  pending_count: number;
  ready_count: number;
  awaiting_count: number;
  settled_count: number;
  refunded_count: number;
  pending_earning: string;
  ready_earning: string;
  awaiting_earning: string;
  settled_earning: string;
  total_earning: string;
  pending_by_currency: CommissionCurrencyBucket[];
  ready_by_currency: CommissionCurrencyBucket[];
  awaiting_by_currency: CommissionCurrencyBucket[];
  settled_by_currency: CommissionCurrencyBucket[];
};

export type SellerCommissionSummary = {
  seller_id: number;
  seller_name: string;
  store_name: string;
  ready_count: number;
  awaiting_count: number;
  settled_count: number;
  refunded_count: number;
  ready_by_currency: { currency: string; seller_earning: string }[];
};

export type AdminCommissionSummary = CommissionSummary & {
  sellers: SellerCommissionSummary[];
  settlements: {
    pending_count: number;
    paid_count: number;
    cancelled_count: number;
    pending_by_currency: CommissionCurrencyBucket[];
    paid_by_currency: CommissionCurrencyBucket[];
  };
};



export type AnalyticsRange = {
  days: number;
  start: string;
  end: string;
};

export type MoneyBucket = {
  currency: string;
  amount: string;
};

export type RevenueBucket = {
  currency: string;
  order_count: number;
  subtotal: string;
  discount_total: string;
  shipping_total: string;
  revenue: string;
  average_order_value: string;
};

export type ItemRevenueBucket = {
  currency: string;
  order_count: number;
  line_count: number;
  units: number;
  revenue: string;
  discount: string;
};

export type AnalyticsSalePoint = {
  date: string;
  currency: string;
  orders: number;
  units: number;
  revenue: string;
};

export type AnalyticsRankedProduct = {
  product_id: number | null;
  slug: string;
  name: string;
  sku: string;
  seller_name: string;
  currency: string;
  units: number;
  revenue: string;
  order_count: number;
};

export type AnalyticsRankedSeller = {
  seller_id: number | null;
  email: string;
  store_name: string;
  currency: string;
  units: number;
  revenue: string;
  order_count: number;
  commission_amount: string;
  seller_earning: string;
};

export type AnalyticsStatusCount = {
  status: string;
  label: string;
  count: number;
};

export type AnalyticsStock = {
  in_stock: number;
  low_stock: number;
  out_of_stock: number;
  backorder: number;
  alerts: number;
};

export type AdminAnalyticsSummary = {
  orders: number;
  paid_orders: number;
  cancelled_orders: number;
  refunded_orders: number;
  customers: number;
  new_customers: number;
  units_sold: number;
  revenue_by_currency: RevenueBucket[];
  product_sales_by_currency: ItemRevenueBucket[];
  products: number;
  active_products: number;
  pending_products: number;
  sellers: number;
  approved_sellers: number;
  pending_sellers: number;
  returns_requested: number;
  returns_refunded: number;
  review_count: number;
  average_rating: string | null;
  commission_by_currency: MoneyBucket[];
  seller_earnings_by_currency: MoneyBucket[];
  settlements_paid_by_currency: MoneyBucket[];
  stock: AnalyticsStock;
};

export type AdminAnalytics = {
  range: AnalyticsRange;
  summary: AdminAnalyticsSummary;
  sales: AnalyticsSalePoint[];
  top_products: AnalyticsRankedProduct[];
  top_sellers: AnalyticsRankedSeller[];
  order_statuses: AnalyticsStatusCount[];
  payment_statuses: AnalyticsStatusCount[];
};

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
