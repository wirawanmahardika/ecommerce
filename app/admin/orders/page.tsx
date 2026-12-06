"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Download, Eye, Search, Trash2, Truck, X } from "lucide-react";
import ConfirmModal from "@/src/components/admin/ConfirmModal";
import PaginationBar, {
  PaginationMeta,
} from "@/src/components/admin/PaginationBar";
import StatusBadge from "@/src/components/admin/StatusBadge";
import { useToast } from "@/src/components/admin/ToastProvider";
import { formatCurrency, formatDate } from "@/src/lib/utils";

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

interface OrderRow {
  id: number;
  status: string;
  voucherCode?: string | null;
  discountAmount?: number;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  shippingAddress: string;
  courier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
  user?: { username: string; fullname: string; email: string } | null;
  items: OrderItem[];
  statusHistory?: OrderStatusHistoryItem[];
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
  const [pendingShip, setPendingShip] = useState<OrderRow | null>(null);
  const [shipCourier, setShipCourier] = useState("JNE");
  const [shipTrackingNumber, setShipTrackingNumber] = useState("");
  const [pendingCancel, setPendingCancel] = useState<OrderRow | null>(null);
  const [pendingDelete, setPendingDelete] = useState<OrderRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadOrders = useCallback(() => {
    const params = new URLSearchParams({
      scope: "all",
      page: String(page),
      limit: "15",
    });
    if (statusFilter) params.set("status", statusFilter);

    fetch(`/api/orders?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setOrders(j.data);
        if (j?.meta) setMeta(j.meta);
      })
      .catch(() => toast("Gagal memuat data pesanan", "error"))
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
          ? `Pesanan #${orderId} dibatalkan, stok & saldo wallet dikembalikan`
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
                return (
                  <tr key={order.id} className="hover:bg-base-200/50">
                    <td className="font-mono text-xs font-bold">#{order.id}</td>
                    <td>
                      <p className="font-medium">{order.user?.fullname ?? "-"}</p>
                      <p className="text-xs text-base-content/60">
                        @{order.user?.username ?? "-"}
                      </p>
                    </td>
                    <td className="text-xs text-base-content/60">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="font-semibold">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td>
                      <StatusBadge status={order.status} />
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
                          {nextOptions.map((s) => (
                            <option key={s} value={s}>
                              &rarr; {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-base-content/40">Final</span>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailOrder(order)}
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
                    colSpan={7}
                    className="py-10 text-center text-base-content/50"
                  >
                    Tidak ada pesanan ditemukan.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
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

              <div className="divide-y divide-base-200 rounded-box border border-base-300">
                {detailOrder.items.map((item) => {
                  const name =
                    item.productName || item.product?.name || "Produk";
                  const img =
                    item.productImageUrl ||
                    item.product?.imageUrl ||
                    "/img/shoes1.png";
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={img}
                          alt={name}
                          className="h-10 w-10 rounded-box bg-base-200 object-contain p-1"
                        />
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
        description="Pembatalan akan mengembalikan stok produk dan me-refund saldo wallet customer secara otomatis."
        confirmLabel="Ya, Batalkan & Refund"
        confirmTone="warning"
        loading={submitting}
        onConfirm={() =>
          pendingCancel && executeStatusUpdate(pendingCancel.id, "cancelled")
        }
        onCancel={() => setPendingCancel(null)}
      />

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
