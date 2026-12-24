export interface UserProfile {
  id: string;
  fullname: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
  emailValidated?: boolean;
  whatsappNumber?: string | null;
  whatsappVerified?: boolean;
  role?: string;
}

export interface WishlistItemRow {
  wishlistId: number;
  id: number;
  name: string;
  slug: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  brandName?: string | null;
  categoryName?: string | null;
  variantCount?: number;
}

export interface SavedAddress {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  province: string;
  city: string;
  district: string;
  postalCode: string;
  mapsUrl?: string | null;
  isDefault: boolean;
}

export interface OrderStatusHistoryItem {
  id: number;
  status: string;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface OrderReviewSummary {
  id: number;
  productId: number;
  rating: number;
  comment: string | null;
}

export interface OrderReturnItemRow {
  orderItemId: number;
  productId: number;
  productName: string;
  variantName?: string | null;
  quantity: number;
  unitPrice: number;
  refundSubtotal: number;
}

export interface OrderReturnSummary {
  id: number;
  type: "return_refund" | "refund_only";
  reason: string;
  description: string;
  evidenceUrl?: string | null;
  items?: OrderReturnItemRow[] | null;
  refundAmount: number;
  returnCourier?: string | null;
  returnTrackingNumber?: string | null;
  refundBankName?: string | null;
  refundAccountNumber?: string | null;
  refundAccountHolder?: string | null;
  stockRestored?: boolean;
  status: "requested" | "approved" | "rejected" | "refunded";
  adminNote?: string | null;
  createdAt: string;
}

export interface OrderRow {
  id: number;
  status: string;
  paymentMethod: "cod" | "transfer" | "qris";
  paymentStatus: "unpaid" | "waiting_verification" | "paid" | "rejected";
  paymentProofUrl?: string | null;
  paymentExpiresAt?: string | null;
  paymentNote?: string | null;
  voucherCode?: string | null;
  discountAmount?: number;
  subtotal?: number;
  shippingFee?: number;
  totalAmount: number;
  shippingAddress: string;
  buyerNote?: string | null;
  shippingServiceLabel?: string | null;
  shippingWeightGrams?: number;
  courier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
  items: Array<{
    id: number;
    productId: number;
    productName?: string;
    variantName?: string | null;
    variantSku?: string | null;
    quantity: number;
    unitPrice?: number;
    totalPrice: number;
    product?: { name: string; imageUrl: string | null } | null;
  }>;
  statusHistory?: OrderStatusHistoryItem[];
  reviews?: OrderReviewSummary[];
  returnRequest?: OrderReturnSummary | null;
}

export type MemberTab = "orders" | "wishlist" | "addresses" | "account";
export type OrderFilter =
  | "all"
  | "need_payment"
  | "active"
  | "shipping"
  | "completed"
  | "cancelled";

export const EMPTY_ADDRESS = {
  label: "Rumah",
  recipientName: "",
  phone: "",
  addressLine: "",
  province: "",
  city: "",
  district: "",
  postalCode: "",
  mapsUrl: "",
  isDefault: true,
};

export const ORDER_STEPS = [
  { key: "pending", label: "Dibuat" },
  { key: "processing", label: "Diproses" },
  { key: "shipped", label: "Dikirim" },
  { key: "delivered", label: "Tiba" },
  { key: "completed", label: "Selesai" },
];

export const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Menunggu", cls: "badge-warning" },
  processing: { label: "Diproses", cls: "badge-info" },
  shipped: { label: "Dikirim", cls: "badge-primary" },
  delivered: { label: "Sampai Tujuan", cls: "badge-accent" },
  completed: { label: "Selesai", cls: "badge-success" },
  cancelled: { label: "Dibatalkan", cls: "badge-error" },
};
