"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Package,
  Printer,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import StatusBadge from "@/src/shared/ui/StatusBadge";
import { useToast } from "@/src/shared/ui/ToastProvider";
import { formatWeight } from "@/src/shared/lib/shipping";
import {
  formatCurrency,
  formatDate,
  formatRemainingPaymentTime,
} from "@/src/shared/lib/utils";
import type { OrderReturnRow, OrderRow } from "./admin-orders.contract";
import OrderPaymentBadge from "./OrderPaymentBadge";
import OrderReturnPanel from "./OrderReturnPanel";

interface OrderDetailModalProps {
  order: OrderRow;
  onClose: () => void;
  onUpdateOrder: (updater: (prev: OrderRow | null) => OrderRow | null) => void;
  onReload: () => void;
}

export default function OrderDetailModal({
  order,
  onClose,
  onUpdateOrder,
  onReload,
}: OrderDetailModalProps) {
  const { toast } = useToast();
  const [paymentNoteInput, setPaymentNoteInput] = useState("");
  const [validatingPayment, setValidatingPayment] = useState(false);

  const handleValidatePayment = async (action: "approve" | "reject") => {
    setValidatingPayment(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/payment`, {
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
          ? `Pembayaran pesanan #${order.id} divalidasi (Lunas). Pesanan kini dapat diproses.`
          : `Bukti pembayaran pesanan #${order.id} ditolak`,
        action === "approve" ? "success" : "info"
      );
      setPaymentNoteInput("");
      onUpdateOrder((prev) =>
        prev && prev.id === order.id
          ? {
              ...prev,
              paymentStatus: action === "approve" ? "paid" : "rejected",
              paymentNote: json.data?.paymentNote ?? null,
              paymentExpiresAt:
                json.data?.paymentExpiresAt ?? prev.paymentExpiresAt,
            }
          : prev
      );
      onReload();
    } finally {
      setValidatingPayment(false);
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-lg">
        <div className="flex items-center justify-between border-b border-base-200 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold">Pesanan #{order.id}</h3>
            <StatusBadge status={order.status} />
            {order.isArchived && (
              <span className="badge badge-ghost badge-xs font-semibold">
                Diarsipkan
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href={`/orders/${order.id}/invoice`}
              target="_blank"
              className="btn btn-outline btn-xs gap-1 border-base-300"
            >
              <FileText className="h-3.5 w-3.5" />
              Invoice
            </Link>
            <Link
              href={`/admin/orders/${order.id}/label`}
              target="_blank"
              className="btn btn-outline btn-xs gap-1 border-base-300"
            >
              <Printer className="h-3.5 w-3.5" />
              Label
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-square btn-sm"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3 text-sm">
          <div className="rounded-box bg-base-200/70 p-3 space-y-1">
            <p>
              <span className="text-base-content/60">Customer:</span>{" "}
              <span className="font-semibold">
                {order.user?.fullname ?? "-"}
              </span>{" "}
              <span className="text-xs text-base-content/60">
                ({order.user?.email ?? "-"})
              </span>
            </p>
            <p>
              <span className="text-base-content/60">Alamat Pengiriman:</span>{" "}
              {order.shippingAddress}
            </p>
            {order.buyerNote && (
              <p>
                <span className="text-base-content/60">Catatan Pembeli:</span>{" "}
                <span className="font-semibold text-warning">
                  {order.buyerNote}
                </span>
              </p>
            )}
            {order.shippingServiceLabel && (
              <p>
                <span className="text-base-content/60">Layanan Kirim:</span>{" "}
                <span className="font-semibold">
                  {order.shippingServiceLabel}
                </span>
                {order.shippingWeightGrams ? (
                  <span className="text-xs text-base-content/60">
                    {" "}
                    ({formatWeight(order.shippingWeightGrams)})
                  </span>
                ) : null}
              </p>
            )}
            {(order.courier || order.trackingNumber) && (
              <p className="flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-primary" />
                <span className="text-base-content/60">Pengiriman:</span>{" "}
                <span className="font-semibold">{order.courier || "-"}</span>
                {order.trackingNumber && (
                  <span className="badge badge-soft badge-primary badge-xs font-mono">
                    {order.trackingNumber}
                  </span>
                )}
              </p>
            )}
            <p className="text-xs text-base-content/60">
              Dibuat pada {formatDate(order.createdAt)}
            </p>
          </div>

          <div className="rounded-box border border-base-300 bg-base-100 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-base-content/70">
                <CreditCard className="h-3.5 w-3.5 text-primary" />
                Informasi Pembayaran
              </div>
              <OrderPaymentBadge order={order} />
            </div>

            {order.paymentMethod !== "cod" && (
              <div className="space-y-2.5 text-xs">
                {order.status === "pending" &&
                  (order.paymentStatus === "unpaid" ||
                    order.paymentStatus === "rejected") &&
                  order.paymentExpiresAt && (
                    <div className="flex items-center gap-2 rounded-box bg-warning/10 px-3 py-2 text-warning">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Batas pembayaran:{" "}
                        <strong>{formatDate(order.paymentExpiresAt)}</strong> (
                        {
                          formatRemainingPaymentTime(order.paymentExpiresAt)
                            .label
                        }
                        )
                      </span>
                    </div>
                  )}
                {order.paymentProofUrl ? (
                  <div className="flex items-center gap-3 rounded-box bg-base-200/70 p-2.5">
                    <a
                      href={order.paymentProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0"
                    >
                      <img
                        src={order.paymentProofUrl}
                        alt="Bukti pembayaran"
                        className="h-16 w-16 rounded-box border border-base-300 object-cover"
                      />
                    </a>
                    <div className="flex-1 space-y-1">
                      <p className="font-semibold">Bukti Pembayaran Diunggah</p>
                      <a
                        href={order.paymentProofUrl}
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
                  <p className="font-medium text-warning">
                    Pembeli belum mengunggah bukti pembayaran.
                  </p>
                )}

                {order.paymentNote && (
                  <p className="text-base-content/70">
                    <span className="font-semibold">Catatan:</span>{" "}
                    {order.paymentNote}
                  </p>
                )}

                {order.status === "pending" && order.paymentStatus !== "paid" && (
                  <div className="space-y-2 border-t border-base-200 pt-2.5">
                    <input
                      type="text"
                      value={paymentNoteInput}
                      onChange={(e) => setPaymentNoteInput(e.target.value)}
                      placeholder="Catatan validasi / alasan penolakan (opsional)..."
                      className="input input-bordered input-xs w-full"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={validatingPayment || !order.paymentProofUrl}
                        onClick={() => handleValidatePayment("approve")}
                        className="btn btn-success btn-xs flex-1 gap-1"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Validasi Lunas
                      </button>
                      <button
                        type="button"
                        disabled={validatingPayment}
                        onClick={() => handleValidatePayment("reject")}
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

          <OrderReturnPanel
            key={order.returnRequest?.id ?? order.id}
            order={order}
            onUpdated={(returnRequest: OrderReturnRow) =>
              onUpdateOrder((prev) =>
                prev ? { ...prev, returnRequest } : null
              )
            }
            onReload={onReload}
          />

          <div className="divide-y divide-base-200 rounded-box border border-base-300">
            {order.items.map((item) => {
              const name = item.productName || item.product?.name || "Produk";
              const img =
                item.productImageUrl || item.product?.imageUrl || null;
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
              <span>{formatCurrency(order.subtotal ?? 0)}</span>
            </div>
            {(order.discountAmount ?? 0) > 0 && (
              <div className="flex justify-between text-success">
                <span>
                  Diskon Voucher
                  {order.voucherCode ? ` (${order.voucherCode})` : ""}
                </span>
                <span>-{formatCurrency(order.discountAmount ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between text-base-content/70">
              <span>Ongkos Kirim</span>
              <span>{formatCurrency(order.shippingFee ?? 0)}</span>
            </div>
            <div className="flex justify-between text-base font-bold">
              <span>Total Pembayaran</span>
              <span className="text-primary">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>
          </div>

          {order.statusHistory && order.statusHistory.length > 0 && (
            <div className="space-y-2 border-t border-base-200 pt-3">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-base-content/70">
                <Clock className="h-3.5 w-3.5 text-primary" />
                Timeline Status Pesanan
              </p>
              <ol className="space-y-2 border-l-2 border-primary/30 pl-3 text-xs">
                {order.statusHistory.map((h) => (
                  <li key={h.id} className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold capitalize">{h.status}</span>
                      {h.actorName && (
                        <span className="text-base-content/60">
                          oleh @{h.actorName}
                        </span>
                      )}
                      <span className="text-[11px] text-base-content/50">
                        {formatDate(h.createdAt)}
                      </span>
                    </div>
                    {h.note && <p className="text-base-content/70">{h.note}</p>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
      <div className="modal-backdrop bg-black/40" onClick={onClose} />
    </div>
  );
}
