import type { OrderStatus, PaymentAttemptStatus, PaymentStatus } from "./types";

export const orderStatuses: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

export const orderStatusLabel: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const orderStatusTone: Record<
  OrderStatus,
  "brand" | "emerald" | "amber" | "rose" | "sky" | "slate"
> = {
  pending: "amber",
  confirmed: "sky",
  processing: "brand",
  shipped: "sky",
  delivered: "emerald",
  cancelled: "rose",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  pending: "Pending",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
};

export const paymentStatusTone: Record<
  PaymentStatus,
  "emerald" | "amber" | "rose" | "sky" | "slate"
> = {
  unpaid: "slate",
  pending: "amber",
  paid: "emerald",
  failed: "rose",
  refunded: "sky",
};

export const paymentAttemptStatuses: PaymentAttemptStatus[] = [
  "created",
  "paid",
  "failed",
  "cancelled",
  "refunded",
];

export const paymentAttemptLabel: Record<PaymentAttemptStatus, string> = {
  created: "Created",
  paid: "Paid",
  failed: "Failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const paymentAttemptTone: Record<
  PaymentAttemptStatus,
  "emerald" | "amber" | "rose" | "sky" | "slate"
> = {
  created: "amber",
  paid: "emerald",
  failed: "rose",
  cancelled: "slate",
  refunded: "sky",
};

export const allowedOrderTransitions: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function formatOrderDate(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
