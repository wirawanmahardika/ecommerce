export interface OrderItem {
  id: number;
  productName?: string;
  productImageUrl?: string | null;
  variantName?: string | null;
  variantSku?: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  product?: { name: string; imageUrl: string | null } | null;
}

export interface OrderStatusHistoryItem {
  id: number;
  status: string;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface OrderReturnItemRow {
  orderItemId: number;
  productName: string;
  variantName?: string | null;
  quantity: number;
  unitPrice: number;
  refundSubtotal: number;
}

export interface OrderReturnRow {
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
  isArchived?: boolean;
  paymentMethod: "cod" | "transfer" | "qris";
  paymentStatus: "unpaid" | "waiting_verification" | "paid" | "rejected";
  paymentProofUrl?: string | null;
  paymentExpiresAt?: string | null;
  paymentNote?: string | null;
  voucherCode?: string | null;
  discountAmount?: number;
  subtotal: number;
  shippingFee: number;
  shippingServiceLabel?: string | null;
  shippingWeightGrams?: number;
  totalAmount: number;
  shippingAddress: string;
  buyerNote?: string | null;
  courier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
  user?: { username: string; fullname: string; email: string } | null;
  items: OrderItem[];
  statusHistory?: OrderStatusHistoryItem[];
  returnRequest?: OrderReturnRow | null;
}

export const STATUS_TABS = [
  { key: "", label: "Semua" },
  { key: "pending", label: "Pending" },
  { key: "processing", label: "Processing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

export const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
};

export function buildOrdersCsv(orders: OrderRow[]): string {
  const headers = [
    "Order ID",
    "Tanggal",
    "Customer",
    "Username",
    "Email",
    "Metode Bayar",
    "Status Bayar",
    "Status Pesanan",
    "Subtotal",
    "Kode Voucher",
    "Diskon",
    "Ongkir",
    "Total Tagihan",
    "Nominal Refund",
    "Pendapatan Bersih",
    "Kurir",
    "Nomor Resi",
    "Catatan Pembeli",
  ];
  const rows = orders.map((o) => {
    const refunded =
      o.returnRequest?.status === "refunded" ? o.returnRequest.refundAmount : 0;
    const net =
      o.status === "cancelled" ? 0 : Math.max(0, o.totalAmount - refunded);
    return [
      `#${o.id}`,
      o.createdAt,
      o.user?.fullname ?? "-",
      o.user?.username ?? "-",
      o.user?.email ?? "-",
      o.paymentMethod,
      o.paymentStatus,
      o.status,
      String(o.subtotal ?? 0),
      o.voucherCode ?? "",
      String(o.discountAmount ?? 0),
      String(o.shippingFee ?? 0),
      String(o.totalAmount),
      String(refunded),
      String(net),
      o.courier ?? "",
      o.trackingNumber ?? "",
      o.buyerNote ?? "",
    ];
  });
  return [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
}
