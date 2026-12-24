"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Download, Search } from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import type { PaginationMeta } from "@/src/shared/ui/PaginationBar";
import { useToast } from "@/src/shared/ui/ToastProvider";
import {
  buildOrdersCsv,
  STATUS_TABS,
  type OrderRow,
} from "./_components/admin-orders.contract";
import OrderDetailModal from "./_components/OrderDetailModal";
import OrdersTable from "./_components/OrdersTable";
import ShipOrderModal from "./_components/ShipOrderModal";

export default function AdminOrdersPage() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [detailOrder, setDetailOrder] = useState<OrderRow | null>(null);
  const [pendingShip, setPendingShip] = useState<OrderRow | null>(null);
  const [pendingCancel, setPendingCancel] = useState<OrderRow | null>(null);
  const [pendingArchive, setPendingArchive] = useState<OrderRow | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sweepingExpired, setSweepingExpired] = useState(false);

  const loadOrders = useCallback(() => {
    const params = new URLSearchParams({
      scope: "all",
      page: String(page),
      limit: "15",
    });
    if (statusFilter) params.set("status", statusFilter);
    if (includeArchived) params.set("includeArchived", "true");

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
  }, [page, statusFilter, includeArchived, toast]);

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
      setPendingShip(order);
      return;
    }
    executeStatusUpdate(order.id, nextStatus);
  };

  const executeArchiveOrder = async () => {
    if (!pendingArchive) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${pendingArchive.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal mengarsipkan pesanan", "error");
        return;
      }
      toast(
        json.message ?? `Status arsip pesanan #${pendingArchive.id} diperbarui`,
        "success"
      );
      loadOrders();
    } finally {
      setSubmitting(false);
      setPendingArchive(null);
    }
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
      const expiredCount = Number(json.data?.expiredCount ?? 0);
      const completedCount = Number(json.data?.completedCount ?? 0);
      const totalChanged = expiredCount + completedCount;
      toast(
        json.message ??
          "Sinkronisasi kedaluwarsa & selesai otomatis berhasil dijalankan",
        totalChanged > 0 ? "success" : "info"
      );
      if (totalChanged > 0) {
        loadOrders();
      }
    } catch {
      toast(
        "Terjadi kesalahan jaringan saat memeriksa pesanan kedaluwarsa",
        "error"
      );
    } finally {
      setSweepingExpired(false);
    }
  };

  const exportCsv = () => {
    const csv = buildOrdersCsv(filteredOrders);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-pesanan-${statusFilter || "all"}-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Laporan keuangan pesanan diekspor ke CSV", "info");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">Kelola Pesanan</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Pantau, proses transisi status, dan kelola pengiriman pesanan
            customer.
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
            {sweepingExpired ? "Menyinkronkan..." : "Sinkronisasi Otomatis"}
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
        <div
          role="tablist"
          className="tabs tabs-box overflow-x-auto bg-base-100 p-1 shadow-xs"
        >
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

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                setIncludeArchived(e.target.checked);
                setPage(1);
              }}
              className="checkbox checkbox-xs checkbox-primary"
            />
            Tampilkan Arsip
          </label>
          <label className="input input-bordered input-sm flex w-full items-center gap-2 bg-base-100 sm:w-64">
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
      </div>

      <OrdersTable
        orders={filteredOrders}
        loading={loading}
        submitting={submitting}
        meta={meta}
        onPageChange={setPage}
        onStatusChange={handleStatusChange}
        onOpenDetail={setDetailOrder}
        onArchive={setPendingArchive}
      />

      {detailOrder && (
        <OrderDetailModal
          key={detailOrder.id}
          order={detailOrder}
          onClose={() => setDetailOrder(null)}
          onUpdateOrder={setDetailOrder}
          onReload={loadOrders}
        />
      )}

      {pendingShip && (
        <ShipOrderModal
          key={pendingShip.id}
          order={pendingShip}
          submitting={submitting}
          onConfirm={(extra) =>
            executeStatusUpdate(pendingShip.id, "shipped", extra)
          }
          onClose={() => setPendingShip(null)}
        />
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
        open={Boolean(pendingArchive)}
        title={
          pendingArchive?.isArchived
            ? `Pulihkan Pesanan #${pendingArchive?.id} dari Arsip?`
            : `Arsipkan Pesanan #${pendingArchive?.id}?`
        }
        description="Pesanan yang diarsipkan disembunyikan dari daftar aktif namun seluruh riwayat transaksi, stok, dan laporan keuangan tetap tersimpan dengan aman."
        confirmLabel={
          pendingArchive?.isArchived ? "Pulihkan Pesanan" : "Arsipkan Pesanan"
        }
        confirmTone="primary"
        loading={submitting}
        onConfirm={executeArchiveOrder}
        onCancel={() => setPendingArchive(null)}
      />
    </div>
  );
}
