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
  commission_rate?: string | null;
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

export type ProductStatus = "draft" | "pending" | "active" | "rejected" | "archived";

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
  commission_rate: string | null;
  category: CategoryOption;
  brand: BrandOption | null;
  seller_email: string;
  primary_image: ProductImage | null;
  stock_status?: StockStatus;
  available_quantity?: number;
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

export interface SellerOrder {
  number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  currency: string;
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
  seller_subtotal: string;
  seller_discount: string;
  seller_total: string;
  shipping_total: string;
  can_manage_status: boolean;
  placed_at: string;
  paid_at: string | null;
  updated_at: string;
  cancelled_at: string | null;
  cancellation_reason: string;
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



export type AnalyticsRange = {
  days: number;
  start: string;
  end: string;
};

export type MoneyBucket = {
  currency: string;
  amount: string;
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

export type SellerAnalyticsSummary = {
  orders: number;
  paid_orders: number;
  cancelled_orders: number;
  units_sold: number;
  revenue_by_currency: ItemRevenueBucket[];
  products: number;
  active_products: number;
  pending_products: number;
  review_count: number;
  average_rating: string | null;
  commission_by_currency: MoneyBucket[];
  seller_earnings_by_currency: MoneyBucket[];
  settled_earning_by_currency: MoneyBucket[];
  pending_earning_by_currency: MoneyBucket[];
  stock: AnalyticsStock;
};

export type SellerAnalytics = {
  range: AnalyticsRange;
  summary: SellerAnalyticsSummary;
  sales: AnalyticsSalePoint[];
  top_products: AnalyticsRankedProduct[];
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
