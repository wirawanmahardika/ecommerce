import type {
  OrderReturnStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "./order.contract";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "COD (Bayar di Tempat)",
  transfer: "Transfer Bank",
  qris: "QRIS",
};

export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
};

export const ALLOWED_RETURN_TRANSITIONS: Record<
  OrderReturnStatus,
  OrderReturnStatus[]
> = {
  requested: ["approved", "rejected"],
  approved: ["refunded"],
  rejected: [],
  refunded: [],
};

export const EXPIRABLE_PAYMENT_METHODS: PaymentMethod[] = ["transfer", "qris"];
export const EXPIRABLE_PAYMENT_STATUSES: PaymentStatus[] = [
  "unpaid",
  "rejected",
];

export function computePaymentExpiryDate(
  hours: number,
  from: Date = new Date()
): Date {
  return new Date(from.getTime() + hours * 60 * 60 * 1000);
}
