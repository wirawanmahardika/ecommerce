"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  Package,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import PaginationBar, {
  PaginationMeta,
} from "@/src/shared/ui/PaginationBar";
import StatusBadge from "@/src/shared/ui/StatusBadge";
import { useToast } from "@/src/shared/ui/ToastProvider";
import { formatWeight } from "@/src/shared/lib/shipping";
import {
  formatCurrency,
  formatDate,
  formatRemainingPaymentTime,
} from "@/src/shared/lib/utils";

interface OrderItem {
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

interface OrderStatusHistoryItem {
  id: number;
  status: string;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}

interface OrderReturnRow {
  id: number;
  type: "return_refund" | "refund_only";
  reason: string;
  description: string;
  evidenceUrl?: string | null;
  refundAmount: number;
  status: "requested" | "approved" | "rejected" | "refunded";
  adminNote?: string | null;
  createdAt: string;
}

interface OrderRow {
  id: number;
  status: string;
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
  courier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
  user?: { username: string; fullname: string; email: string } | null;
  items: OrderItem[];
  statusHistory?: OrderStatusHistoryItem[];
  returnRequest?: OrderReturnRow | null;
}

const STATUS_TABS = [
  { key: "", label: "Semua" },
  { key: "pending", label: "Pending" },
  { key: "processing", label: "Processing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
};

export default function AdminOrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [detailOrder, setDetailOrder] = useState<OrderRow | null>(null);
  const [paymentNoteInput, setPaymentNoteInput] = useState("");
  const [validatingPayment, setValidatingPayment] = useState(false);
  const [returnNoteInput, setReturnNoteInput] = useState("");
  const [updatingReturn, setUpdatingReturn] = useState(false);
  const [pendingShip, setPendingShip] = useState<OrderRow | null>(null);
  const [shipCourier, setShipCourier] = useState("JNE");
  const [shipTrackingNumber, setShipTrackingNumber] = useState("");
  const [pendingCancel, setPendingCancel] = useState<OrderRow | null>(null);
  const [pendingDelete, setPendingDelete] = useState<OrderRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sweepingExpired, setSweepingExpired] = useState(false);

  const loadOrders = useCallback(() => {
    const params = new URLSearchParams({
      scope: "all",
      page: String(page),
      limit: "15",
    });
    if (statusFilter) params.set("status", statusFilter);

    fetch(`/api/orders?${params.toString()}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json().catch(() => null);
        if (!r.ok) {
          throw new Error(j?.message ?? "Gagal memuat data pesanan");
        }
        return j;
      })
      .then((j) => {
        setOrders(j?.data ?? []);
        if (j?.meta) setMeta(j.meta);
      })
      .catch((err: unknown) =>
        toast(
          err instanceof Error ? err.message : "Gagal memuat data pesanan",
          "error"
        )
      )
      .finally(() => setLoading(false));
  }, [page, statusFilter, toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        String(o.id).includes(q) ||
        o.user?.fullname?.toLowerCase().includes(q) ||
        o.user?.username?.toLowerCase().includes(q) ||
        o.user?.email?.toLowerCase().includes(q)
    );
  }, [orders, search]);

  const executeStatusUpdate = async (
    orderId: number,
    status: string,
    extra?: { courier?: string; trackingNumber?: string }
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal mengubah status pesanan", "error");
        return;
      }
      toast(
        status === "cancelled"
          ? `Pesanan #${orderId} dibatalkan dan stok produk dikembalikan`
          : status === "shipped"
            ? `Pesanan #${orderId} dikirim${extra?.trackingNumber ? ` (Resi: ${extra.trackingNumber})` : ""}`
            : `Status pesanan #${orderId} diubah ke ${status}`,
        "success"
      );
      loadOrders();
    } finally {
      setSubmitting(false);
      setPendingCancel(null);
      setPendingShip(null);
    }
  };

  const handleStatusChange = (order: OrderRow, nextStatus: string) => {
    if (nextStatus === order.status) return;
    if (nextStatus === "cancelled") {
      setPendingCancel(order);
      return;
    }
    if (nextStatus === "shipped") {
      setShipCourier(order.courier || "JNE");
      setShipTrackingNumber(order.trackingNumber || "");
      setPendingShip(order);
      return;
    }
    executeStatusUpdate(order.id, nextStatus);
  };

  const executeDeleteOrder = async () => {
    if (!pendingDelete) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menghapus pesanan", "error");
        return;
      }
      toast(`Pesanan #${pendingDelete.id} berhasil dihapus`, "success");
      loadOrders();
    } finally {
      setSubmitting(false);
      setPendingDelete(null);
    }
  };

  const handleValidatePayment = async (
    orderId: number,
    action: "approve" | "reject"
  ) => {
    setValidatingPayment(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/payment`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          note: paymentNoteInput.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal memvalidasi pembayaran", "error");
        return;
      }
      toast(
        action === "approve"
          ? `Pembayaran pesanan #${orderId} divalidasi (Lunas). Pesanan kini dapat diproses.`
          : `Bukti pembayaran pesanan #${orderId} ditolak`,
        action === "approve" ? "success" : "info"
      );
      setPaymentNoteInput("");
      setDetailOrder((prev) =>
        prev && prev.id === orderId
          ? {
              ...prev,
              paymentStatus: action === "approve" ? "paid" : "rejected",
              paymentNote: json.data?.paymentNote ?? null,
              paymentExpiresAt: json.data?.paymentExpiresAt ?? prev.paymentExpiresAt,
            }
          : prev
      );
      loadOrders();
    } finally {
      setValidatingPayment(false);
    }
  };

  const renderPaymentBadge = (order: OrderRow) => {
    const methodLabel: Record<OrderRow["paymentMethod"], string> = {
      cod: "COD",
      transfer: "Transfer",
      qris: "QRIS",
    };
    const statusMap: Record<
      OrderRow["paymentStatus"],
      { label: string; cls: string }
    > = {
      unpaid: {
        label: order.paymentMethod === "cod" ? "COD" : "Belum Bayar",
        cls: order.paymentMethod === "cod" ? "badge-ghost" : "badge-warning",
      },
      waiting_verification: {
        label: "Perlu Validasi",
        cls: "badge-info",
      },
      paid: {
        label: "Lunas",
        cls: "badge-success",
      },
      rejected: {
        label: "Ditolak",
        cls: "badge-error",
      },
    };
    const info = statusMap[order.paymentStatus] ?? {
      label: order.paymentStatus,
      cls: "badge-ghost",
    };
    const showDeadline =
      order.status === "pending" &&
      (order.paymentMethod === "transfer" || order.paymentMethod === "qris") &&
      (order.paymentStatus === "unpaid" || order.paymentStatus === "rejected") &&
      Boolean(order.paymentExpiresAt);
    const remaining =
      showDeadline && order.paymentExpiresAt
        ? formatRemainingPaymentTime(order.paymentExpiresAt)
        : null;
    return (
      <div className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-base-content/70">
          {methodLabel[order.paymentMethod] ?? order.paymentMethod}
        </span>
        <span className={`badge badge-soft badge-xs font-semibold ${info.cls}`}>
          {info.label}
        </span>
        {remaining && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
              remaining.expired || remaining.isUrgent
                ? "text-error"
                : "text-base-content/60"
            }`}
          >
            <Clock className="h-3 w-3 shrink-0" />
            {remaining.label}
          </span>
        )}
      </div>
    );
  };

  const handleSweepExpired = async () => {
    setSweepingExpired(true);
    try {
      const res = await fetch("/api/orders/expire", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal memeriksa pesanan kedaluwarsa", "error");
        return;
      }
      const count = Number(json.data?.expiredCount ?? 0);
      toast(
        json.message ??
          (count > 0
            ? `${count} pesanan kedaluwarsa dibatalkan otomatis`
            : "Tidak ada pesanan yang melewati batas waktu pembayaran"),
        count > 0 ? "success" : "info"
      );
      if (count > 0) {
        loadOrders();
      }
    } catch {
      toast("Terjadi kesalahan jaringan saat memeriksa pesanan kedaluwarsa", "error");
    } finally {
      setSweepingExpired(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      "Order ID",
      "Customer",
      "Username",
      "Email",
      "Status",
      "Total",
      "Tanggal",
    ];
    const rows = filteredOrders.map((o) => [
      `#${o.id}`,
      o.user?.fullname ?? "-",
      o.user?.username ?? "-",
      o.user?.email ?? "-",
      o.status,
      String(o.totalAmount),
      o.createdAt,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${statusFilter || "all"}-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Data pesanan diekspor ke CSV", "info");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">Kelola Pesanan</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Pantau, proses transisi status, dan kelola pengiriman pesanan customer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSweepExpired}
            disabled={sweepingExpired}
            className="btn btn-outline btn-sm gap-2 border-base-300"
          >
            <Clock className="h-4 w-4" />
            {sweepingExpired ? "Memeriksa..." : "Cek Kedaluwarsa"}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredOrders.length === 0}
            className="btn btn-outline btn-sm gap-2 border-base-300"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div role="tablist" className="tabs tabs-box bg-base-100 p-1 shadow-xs overflow-x-auto">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key || "all"}
              type="button"
              role="tab"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`tab tab-sm whitespace-nowrap ${
                statusFilter === tab.key ? "tab-active font-semibold" : ""
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="input input-bordered input-sm flex w-full items-center gap-2 bg-base-100 lg:w-72">
          <Search className="h-4 w-4 text-base-content/50" />
          <input
            type="text"
            placeholder="Cari #ID, nama, atau username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="grow"
          />
        </label>
      </div>

      <div className="card card-border bg-base-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="table">
            <thead className="bg-base-200">
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Pembayaran</th>
                <th>Tanggal</th>
                <th>Total</th>
                <th>Status</th>
                <th>Ubah Status</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => {
                const nextOptions = ALLOWED_TRANSITIONS[order.status] ?? [];
                const needsPaymentValidation =
                  order.status === "pending" &&
                  (order.paymentMethod === "transfer" ||
                    order.paymentMethod === "qris") &&
                  order.paymentStatus !== "paid";
                return (
                  <tr key={order.id} className="hover:bg-base-200/50">
                    <td className="font-mono text-xs font-bold">#{order.id}</td>
                    <td>
                      <p className="font-medium">{order.user?.fullname ?? "-"}</p>
                      <p className="text-xs text-base-content/60">
                        @{order.user?.username ?? "-"}
                      </p>
                    </td>
                    <td>{renderPaymentBadge(order)}</td>
                    <td className="text-xs text-base-content/60">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="font-semibold">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={order.status} />
                        {order.returnRequest && (
                          <span
                            className={`badge badge-soft badge-xs gap-1 font-semibold ${
                              order.returnRequest.status === "refunded"
                                ? "badge-success"
                                : order.returnRequest.status === "approved"
                                  ? "badge-info"
                                  : order.returnRequest.status === "rejected"
                                    ? "badge-error"
                                    : "badge-warning"
                            }`}
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                            Retur:{" "}
                            {order.returnRequest.status === "requested"
                              ? "Menunggu"
                              : order.returnRequest.status === "approved"
                                ? "Disetujui"
                                : order.returnRequest.status === "refunded"
                                  ? "Refund"
                                  : "Ditolak"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      {nextOptions.length > 0 ? (
                        <select
                          value=""
                          disabled={submitting}
                          onChange={(e) => {
                            if (e.target.value) {
                              handleStatusChange(order, e.target.value);
                            }
                          }}
                          className="select select-bordered select-xs font-medium capitalize"
                        >
                          <option value="" disabled>
                            Pilih aksi...
                          </option>
                          {nextOptions.map((s) => {
                            const blockedByPayment =
                              s === "processing" && needsPaymentValidation;
                            return (
                              <option
                                key={s}
                                value={s}
                                disabled={blockedByPayment}
                              >
                                &rarr; {s}
                                {blockedByPayment
                                  ? " (Validasi bayar dulu)"
                                  : ""}
                              </option>
                            );
                          })}
                        </select>
                      ) : (
                        <span className="text-xs text-base-content/40">Final</span>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {order.status === "pending" &&
                          order.paymentStatus === "waiting_verification" && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentNoteInput("");
                                setDetailOrder(order);
                              }}
                              className="btn btn-info btn-xs gap-1"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Validasi
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentNoteInput("");
                            setReturnNoteInput("");
                            setDetailOrder(order);
                          }}
                          className="btn btn-outline btn-xs gap-1 border-base-300"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(order)}
                          className="btn btn-outline btn-error btn-square btn-xs"
                          aria-label={`Hapus pesanan #${order.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && filteredOrders.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 text-center text-base-content/50"
                  >
                    Tidak ada pesanan ditemukan.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <span className="loading loading-spinner loading-md text-primary" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar meta={meta} onPageChange={setPage} />
      </div>

      {detailOrder && (
        <div className="modal modal-open">
          <div className="modal-box max-w-lg">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <div className="flex items-center gap-2.5">
                <h3 className="text-lg font-bold">Pesanan #{detailOrder.id}</h3>
                <StatusBadge status={detailOrder.status} />
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-box bg-base-200/70 p-3 space-y-1">
                <p>
                  <span className="text-base-content/60">Customer:</span>{" "}
                  <span className="font-semibold">
                    {detailOrder.user?.fullname ?? "-"}
                  </span>{" "}
                  <span className="text-xs text-base-content/60">
                    ({detailOrder.user?.email ?? "-"})
                  </span>
                </p>
                <p>
                  <span className="text-base-content/60">Alamat Pengiriman:</span>{" "}
                  {detailOrder.shippingAddress}
                </p>
                {detailOrder.shippingServiceLabel && (
                  <p>
                    <span className="text-base-content/60">Layanan Kirim:</span>{" "}
                    <span className="font-semibold">
                      {detailOrder.shippingServiceLabel}
                    </span>
                    {detailOrder.shippingWeightGrams ? (
                      <span className="text-xs text-base-content/60">
                        {" "}
                        ({formatWeight(detailOrder.shippingWeightGrams)})
                      </span>
                    ) : null}
                  </p>
                )}
                {(detailOrder.courier || detailOrder.trackingNumber) && (
                  <p className="flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5 text-primary" />
                    <span className="text-base-content/60">Pengiriman:</span>{" "}
                    <span className="font-semibold">
                      {detailOrder.courier || "-"}
                    </span>
                    {detailOrder.trackingNumber && (
                      <span className="badge badge-soft badge-primary badge-xs font-mono">
                        {detailOrder.trackingNumber}
                      </span>
                    )}
                  </p>
                )}
                <p className="text-xs text-base-content/60">
                  Dibuat pada {formatDate(detailOrder.createdAt)}
                </p>
              </div>

              {/* Payment & Proof Validation Panel */}
              <div className="rounded-box border border-base-300 bg-base-100 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-base-content/70">
                    <CreditCard className="h-3.5 w-3.5 text-primary" />
                    Informasi Pembayaran
                  </div>
                  {renderPaymentBadge(detailOrder)}
                </div>

                {detailOrder.paymentMethod !== "cod" && (
                  <div className="space-y-2.5 text-xs">
                    {detailOrder.status === "pending" &&
                      (detailOrder.paymentStatus === "unpaid" ||
                        detailOrder.paymentStatus === "rejected") &&
                      detailOrder.paymentExpiresAt && (
                        <div className="flex items-center gap-2 rounded-box bg-warning/10 px-3 py-2 text-warning">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Batas pembayaran:{" "}
                            <strong>
                              {formatDate(detailOrder.paymentExpiresAt)}
                            </strong>{" "}
                            (
                            {
                              formatRemainingPaymentTime(
                                detailOrder.paymentExpiresAt
                              ).label
                            }
                            )
                          </span>
                        </div>
                      )}
                    {detailOrder.paymentProofUrl ? (
                      <div className="flex items-center gap-3 rounded-box bg-base-200/70 p-2.5">
                        <a
                          href={detailOrder.paymentProofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0"
                        >
                          <img
                            src={detailOrder.paymentProofUrl}
                            alt="Bukti pembayaran"
                            className="h-16 w-16 rounded-box border border-base-300 object-cover"
                          />
                        </a>
                        <div className="flex-1 space-y-1">
                          <p className="font-semibold">
                            Bukti Pembayaran Diunggah
                          </p>
                          <a
                            href={detailOrder.paymentProofUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="link link-primary inline-flex items-center gap-1"
                          >
                            Buka gambar ukuran penuh
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ) : (
                      <p className="text-warning font-medium">
                        Pembeli belum mengunggah bukti pembayaran.
                      </p>
                    )}

                    {detailOrder.paymentNote && (
                      <p className="text-base-content/70">
                        <span className="font-semibold">Catatan:</span>{" "}
                        {detailOrder.paymentNote}
                      </p>
                    )}

                    {detailOrder.status === "pending" &&
                      detailOrder.paymentStatus !== "paid" && (
                        <div className="space-y-2 border-t border-base-200 pt-2.5">
                          <input
                            type="text"
                            value={paymentNoteInput}
                            onChange={(e) =>
                              setPaymentNoteInput(e.target.value)
                            }
                            placeholder="Catatan validasi / alasan penolakan (opsional)..."
                            className="input input-bordered input-xs w-full"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={
                                validatingPayment ||
                                !detailOrder.paymentProofUrl
                              }
                              onClick={() =>
                                handleValidatePayment(detailOrder.id, "approve")
                              }
                              className="btn btn-success btn-xs flex-1 gap-1"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Validasi Lunas
                            </button>
                            <button
                              type="button"
                              disabled={validatingPayment}
                              onClick={() =>
                                handleValidatePayment(detailOrder.id, "reject")
                              }
                              className="btn btn-error btn-outline btn-xs flex-1 gap-1"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Tolak Bukti
                            </button>
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </div>

              {/* Return / Refund Management Panel */}
              {detailOrder.returnRequest && (
                <div className="rounded-box border border-warning/40 bg-warning/8 p-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-base-content">
                      <RotateCcw className="h-3.5 w-3.5 text-warning" />
                      Pengajuan Retur / Refund
                    </div>
                    <span
                      className={`badge badge-sm font-bold ${
                        detailOrder.returnRequest.status === "refunded"
                          ? "badge-success"
                          : detailOrder.returnRequest.status === "approved"
                            ? "badge-info"
                            : detailOrder.returnRequest.status === "rejected"
                              ? "badge-error"
                              : "badge-warning"
                      }`}
                    >
                      {detailOrder.returnRequest.status === "requested"
                        ? "Menunggu"
                        : detailOrder.returnRequest.status === "approved"
                          ? "Disetujui"
                          : detailOrder.returnRequest.status === "refunded"
                            ? "Refund Selesai"
                            : "Ditolak"}
                    </span>
                  </div>
                  <p>
                    <span className="text-base-content/60">Jenis:</span>{" "}
                    <strong>
                      {detailOrder.returnRequest.type === "return_refund"
                        ? "Retur Barang & Refund"
                        : "Refund Dana Saja"}
                    </strong>
                  </p>
                  <p>
                    <span className="text-base-content/60">Alasan:</span>{" "}
                    <strong>{detailOrder.returnRequest.reason}</strong>
                  </p>
                  <p className="text-base-content/80">
                    {detailOrder.returnRequest.description}
                  </p>
                  <p>
                    <span className="text-base-content/60">Nominal Refund:</span>{" "}
                    <strong className="tabular-nums">
                      {formatCurrency(detailOrder.returnRequest.refundAmount)}
                    </strong>
                  </p>
                  {detailOrder.returnRequest.evidenceUrl && (
                    <a
                      href={detailOrder.returnRequest.evidenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="link link-primary inline-flex items-center gap-1 font-semibold"
                    >
                      Lihat foto bukti pembeli
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {detailOrder.returnRequest.adminNote && (
                    <p className="text-base-content/80">
                      <span className="font-semibold">Catatan Admin:</span>{" "}
                      {detailOrder.returnRequest.adminNote}
                    </p>
                  )}

                  {(detailOrder.returnRequest.status === "requested" ||
                    detailOrder.returnRequest.status === "approved") && (
                    <div className="space-y-2 border-t border-base-300/60 pt-2.5">
                      <input
                        type="text"
                        value={returnNoteInput}
                        onChange={(e) => setReturnNoteInput(e.target.value)}
                        placeholder="Catatan keputusan retur/refund (opsional)..."
                        className="input input-bordered input-xs w-full bg-base-100"
                      />
                      <div className="flex flex-wrap gap-2">
                        {detailOrder.returnRequest.status === "requested" && (
                          <>
                            <button
                              type="button"
                              disabled={updatingReturn}
                              onClick={async () => {
                                setUpdatingReturn(true);
                                try {
                                  const res = await fetch(
                                    `/api/orders/${detailOrder.id}/return`,
                                    {
                                      method: "PATCH",
                                      headers: {
                                        "Content-Type": "application/json",
                                      },
                                      body: JSON.stringify({
                                        status: "approved",
                                        adminNote:
                                          returnNoteInput.trim() || null,
                                      }),
                                    }
                                  );
                                  const json = await res.json();
                                  if (!res.ok) {
                                    toast(
                                      json.message ?? "Gagal menyetujui retur",
                                      "error"
                                    );
                                    return;
                                  }
                                  toast(
                                    `Retur pesanan #${detailOrder.id} disetujui`,
                                    "success"
                                  );
                                  setReturnNoteInput("");
                                  setDetailOrder((prev) =>
                                    prev
                                      ? { ...prev, returnRequest: json.data }
                                      : null
                                  );
                                  loadOrders();
                                } finally {
                                  setUpdatingReturn(false);
                                }
                              }}
                              className="btn btn-info btn-xs flex-1 gap-1"
                            >
                              Setujui Retur
                            </button>
                            <button
                              type="button"
                              disabled={updatingReturn}
                              onClick={async () => {
                                setUpdatingReturn(true);
                                try {
                                  const res = await fetch(
                                    `/api/orders/${detailOrder.id}/return`,
                                    {
                                      method: "PATCH",
                                      headers: {
                                        "Content-Type": "application/json",
                                      },
                                      body: JSON.stringify({
                                        status: "rejected",
                                        adminNote:
                                          returnNoteInput.trim() || null,
                                      }),
                                    }
                                  );
                                  const json = await res.json();
                                  if (!res.ok) {
                                    toast(
                                      json.message ?? "Gagal menolak retur",
                                      "error"
                                    );
                                    return;
                                  }
                                  toast(
                                    `Retur pesanan #${detailOrder.id} ditolak`,
                                    "info"
                                  );
                                  setReturnNoteInput("");
                                  setDetailOrder((prev) =>
                                    prev
                                      ? { ...prev, returnRequest: json.data }
                                      : null
                                  );
                                  loadOrders();
                                } finally {
                                  setUpdatingReturn(false);
                                }
                              }}
                              className="btn btn-error btn-outline btn-xs flex-1 gap-1"
                            >
                              Tolak Retur
                            </button>
                          </>
                        )}
                        {detailOrder.returnRequest.status === "approved" && (
                          <button
                            type="button"
                            disabled={updatingReturn}
                            onClick={async () => {
                              setUpdatingReturn(true);
                              try {
                                const res = await fetch(
                                  `/api/orders/${detailOrder.id}/return`,
                                  {
                                    method: "PATCH",
                                    headers: {
                                      "Content-Type": "application/json",
                                    },
                                    body: JSON.stringify({
                                      status: "refunded",
                                      adminNote:
                                        returnNoteInput.trim() || null,
                                    }),
                                  }
                                );
                                const json = await res.json();
                                if (!res.ok) {
                                  toast(
                                    json.message ??
                                      "Gagal menandai refund selesai",
                                    "error"
                                  );
                                  return;
                                }
                                toast(
                                  `Refund pesanan #${detailOrder.id} ditandai selesai`,
                                  "success"
                                );
                                setReturnNoteInput("");
                                setDetailOrder((prev) =>
                                  prev
                                    ? { ...prev, returnRequest: json.data }
                                    : null
                                );
                                loadOrders();
                              } finally {
                                setUpdatingReturn(false);
                              }
                            }}
                            className="btn btn-success btn-xs flex-1 gap-1"
                          >
                            Tandai Refund Selesai
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="divide-y divide-base-200 rounded-box border border-base-300">
                {detailOrder.items.map((item) => {
                  const name =
                    item.productName || item.product?.name || "Produk";
                  const img =
                    item.productImageUrl ||
                    item.product?.imageUrl ||
                    null;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="flex items-center gap-2.5">
                        {img ? (
                          <img
                            src={img}
                            alt={name}
                            className="h-10 w-10 rounded-box bg-base-200 object-contain p-1"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-box bg-base-200 text-base-content/30">
                            <Package className="h-5 w-5" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium">{name}</p>
                          {item.variantName && (
                            <p className="text-xs text-primary">
                              Varian: {item.variantName}
                              {item.variantSku ? ` (${item.variantSku})` : ""}
                            </p>
                          )}
                          <p className="text-xs text-base-content/60">
                            {item.quantity} x {formatCurrency(item.unitPrice)}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold">
                        {formatCurrency(item.totalPrice)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1 border-t border-base-200 pt-3 text-sm">
                <div className="flex justify-between text-base-content/70">
                  <span>Subtotal</span>
                  <span>{formatCurrency(detailOrder.subtotal ?? 0)}</span>
                </div>
                {(detailOrder.discountAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-success">
                    <span>
                      Diskon Voucher
                      {detailOrder.voucherCode
                        ? ` (${detailOrder.voucherCode})`
                        : ""}
                    </span>
                    <span>-{formatCurrency(detailOrder.discountAmount ?? 0)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base-content/70">
                  <span>Ongkos Kirim</span>
                  <span>{formatCurrency(detailOrder.shippingFee ?? 0)}</span>
                </div>
                <div className="flex justify-between text-base font-bold">
                  <span>Total Pembayaran</span>
                  <span className="text-primary">
                    {formatCurrency(detailOrder.totalAmount)}
                  </span>
                </div>
              </div>

              {detailOrder.statusHistory &&
                detailOrder.statusHistory.length > 0 && (
                  <div className="space-y-2 border-t border-base-200 pt-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-base-content/70">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      Timeline Status Pesanan
                    </p>
                    <ol className="space-y-2 border-l-2 border-primary/30 pl-3 text-xs">
                      {detailOrder.statusHistory.map((h) => (
                        <li key={h.id} className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold capitalize">
                              {h.status}
                            </span>
                            {h.actorName && (
                              <span className="text-base-content/60">
                                oleh @{h.actorName}
                              </span>
                            )}
                            <span className="text-[11px] text-base-content/50">
                              {formatDate(h.createdAt)}
                            </span>
                          </div>
                          {h.note && (
                            <p className="text-base-content/70">{h.note}</p>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
            </div>
          </div>
          <div
            className="modal-backdrop bg-black/40"
            onClick={() => setDetailOrder(null)}
          />
        </div>
      )}

      {pendingShip && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-bold">
                  Kirim Pesanan #{pendingShip.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingShip(null)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeStatusUpdate(pendingShip.id, "shipped", {
                  courier: shipCourier,
                  trackingNumber: shipTrackingNumber,
                });
              }}
              className="mt-4 space-y-4"
            >
              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">Kurir Pengiriman</legend>
                <select
                  value={shipCourier}
                  onChange={(e) => setShipCourier(e.target.value)}
                  className="select select-bordered select-sm w-full"
                >
                  <option value="JNE">JNE</option>
                  <option value="J&T Express">J&T Express</option>
                  <option value="SiCepat">SiCepat</option>
                  <option value="AnterAja">AnterAja</option>
                  <option value="Pos Indonesia">Pos Indonesia</option>
                  <option value="GoSend">GoSend</option>
                </select>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">Nomor Resi</legend>
                <input
                  type="text"
                  required
                  value={shipTrackingNumber}
                  onChange={(e) => setShipTrackingNumber(e.target.value)}
                  placeholder="Contoh: JNE123456789ID"
                  className="input input-bordered input-sm w-full font-mono"
                />
              </fieldset>

              <div className="modal-action">
                <button
                  type="button"
                  onClick={() => setPendingShip(null)}
                  className="btn btn-ghost btn-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || !shipTrackingNumber.trim()}
                  className="btn btn-primary btn-sm"
                >
                  {submitting ? "Menyimpan..." : "Konfirmasi Pengiriman"}
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-black/40"
            onClick={() => setPendingShip(null)}
          />
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingCancel)}
        title={`Batalkan Pesanan #${pendingCancel?.id}?`}
        description="Pembatalan akan mengembalikan stok produk dan kuota voucher secara otomatis."
        confirmLabel="Ya, Batalkan Pesanan"
        confirmTone="warning"
        loading={submitting}
        onConfirm={() =>
          pendingCancel && executeStatusUpdate(pendingCancel.id, "cancelled")
        }
        onCancel={() => setPendingCancel(null)}
      />

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={`Hapus Pesanan #${pendingDelete?.id}?`}
        description="Data pesanan yang dihapus tidak dapat dikembalikan."
        confirmLabel="Hapus Pesanan"
        confirmTone="error"
        loading={submitting}
        onConfirm={executeDeleteOrder}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
