"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { OrderCard, type ReviewTarget } from "./OrderCard";
import type { OrderFilter, OrderRow } from "./profile.contract";

interface OrdersTabProps {
  orders: OrderRow[];
  nowMs: number;
  onRefresh: () => void;
  onMessage: (message: string | null) => void;
  onOpenCancel: (order: OrderRow) => void;
  onOpenReturn: (order: OrderRow) => void;
  onOpenReview: (target: ReviewTarget) => void;
}

export function OrdersTab({
  orders,
  nowMs,
  onRefresh,
  onMessage,
  onOpenCancel,
  onOpenReturn,
  onOpenReview,
}: OrdersTabProps) {
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [copiedTracking, setCopiedTracking] = useState<string | null>(null);
  const [uploadingOrderId, setUploadingOrderId] = useState<number | null>(null);

  const needPaymentCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "pending" &&
          o.paymentMethod !== "cod" &&
          (o.paymentStatus === "unpaid" || o.paymentStatus === "rejected")
      ).length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === "all") return true;
      if (orderFilter === "need_payment") {
        return (
          o.status === "pending" &&
          o.paymentMethod !== "cod" &&
          (o.paymentStatus === "unpaid" || o.paymentStatus === "rejected")
        );
      }
      if (orderFilter === "active") {
        return o.status === "pending" || o.status === "processing";
      }
      if (orderFilter === "shipping") {
        return o.status === "shipped" || o.status === "delivered";
      }
      if (orderFilter === "completed") return o.status === "completed";
      if (orderFilter === "cancelled") return o.status === "cancelled";
      return true;
    });
  }, [orders, orderFilter]);

  const handleCopyResi = (resi: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(resi).catch(() => {});
      setCopiedTracking(resi);
      setTimeout(() => setCopiedTracking(null), 1800);
    }
  };

  const handleUploadPaymentProof = async (orderId: number, file: File) => {
    setUploadingOrderId(orderId);
    onMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "payments");

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok || !uploadJson.data?.url) {
        onMessage(uploadJson.message ?? "Gagal mengunggah bukti pembayaran");
        return;
      }

      const proofRes = await fetch(`/api/orders/${orderId}/payment-proof`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentProofUrl: uploadJson.data.url }),
      });
      const proofJson = await proofRes.json();
      if (!proofRes.ok) {
        onMessage(proofJson.message ?? "Gagal menyimpan bukti pembayaran");
        return;
      }

      onMessage(
        "Bukti pembayaran berhasil diunggah dan menunggu validasi admin."
      );
      onRefresh();
    } finally {
      setUploadingOrderId(null);
    }
  };

  const handleConfirmDelivered = async (orderId: number) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "completed" }),
    });
    if (res.ok) {
      onMessage(
        "Terima kasih! Pesanan dikonfirmasi selesai. Anda kini dapat memberi ulasan produk."
      );
      onRefresh();
    }
  };

  const orderFilters: Array<{
    key: OrderFilter;
    label: string;
    badge?: number;
  }> = [
    { key: "all", label: "Semua", badge: orders.length },
    {
      key: "need_payment",
      label: "Perlu Bukti Bayar",
      badge: needPaymentCount > 0 ? needPaymentCount : undefined,
    },
    { key: "active", label: "Diproses" },
    { key: "shipping", label: "Dikirim" },
    { key: "completed", label: "Selesai" },
    { key: "cancelled", label: "Dibatalkan" },
  ];

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {orderFilters.map((f) => {
          const active = orderFilter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setOrderFilter(f.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                active
                  ? "bg-neutral text-neutral-content shadow-2xs"
                  : "border border-base-300 bg-base-100 text-base-content/70 hover:border-primary/40 hover:text-base-content"
              }`}
            >
              <span>{f.label}</span>
              {f.badge !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                    active
                      ? "bg-neutral-content/20 text-neutral-content"
                      : f.key === "need_payment"
                        ? "bg-warning/20 text-warning"
                        : "bg-base-200 text-base-content/70"
                  }`}
                >
                  {f.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 bg-base-100 px-6 py-20 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-base-200 text-base-content/30">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h3 className="text-base font-extrabold">
            Belum ada pesanan pada kategori ini
          </h3>
          <p className="mt-1 max-w-sm text-xs text-base-content/60">
            Mulai jelajahi koleksi produk terbaru dan buat pesanan pertamamu.
          </p>
          <Link
            href="/toko"
            className="btn btn-primary btn-sm mt-5 rounded-full px-6 font-bold"
          >
            Belanja Sekarang
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              nowMs={nowMs}
              copiedTracking={copiedTracking}
              uploadingOrderId={uploadingOrderId}
              onCopyResi={handleCopyResi}
              onUploadPaymentProof={handleUploadPaymentProof}
              onConfirmDelivered={handleConfirmDelivered}
              onOpenCancel={onOpenCancel}
              onOpenReturn={onOpenReturn}
              onOpenReview={onOpenReview}
              onRefresh={onRefresh}
              onMessage={onMessage}
            />
          ))}
        </div>
      )}
    </section>
  );
}
