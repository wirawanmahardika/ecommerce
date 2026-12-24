"use client";

import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  FileText,
  MapPin,
  MessageSquarePlus,
  Package,
  RotateCcw,
  Star,
  TicketPercent,
  Truck,
  XCircle,
} from "lucide-react";
import { formatWeight } from "@/src/shared/lib/shipping";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import { OrderPaymentSection } from "./OrderPaymentSection";
import { OrderReturnSection } from "./OrderReturnSection";
import { OrderStatusStepper } from "./OrderStatusStepper";
import { STATUS_LABELS, type OrderRow } from "./profile.contract";

export interface ReviewTarget {
  orderId: number;
  productId: number;
  productName: string;
  rating: number;
  comment: string;
}

interface OrderCardProps {
  order: OrderRow;
  nowMs: number;
  copiedTracking: string | null;
  uploadingOrderId: number | null;
  onCopyResi: (resi: string) => void;
  onUploadPaymentProof: (orderId: number, file: File) => void;
  onConfirmDelivered: (orderId: number) => void;
  onOpenCancel: (order: OrderRow) => void;
  onOpenReturn: (order: OrderRow) => void;
  onOpenReview: (target: ReviewTarget) => void;
  onRefresh: () => void;
  onMessage: (message: string | null) => void;
}

function StatusBadge({ status }: { status: string }) {
  const info = STATUS_LABELS[status] ?? { label: status, cls: "badge-ghost" };
  return (
    <span className={`badge badge-soft badge-sm font-bold ${info.cls}`}>
      {info.label}
    </span>
  );
}

function PaymentBadges({
  method,
  status,
}: {
  method: OrderRow["paymentMethod"];
  status: OrderRow["paymentStatus"];
}) {
  const methodLabel: Record<OrderRow["paymentMethod"], string> = {
    cod: "COD",
    transfer: "Transfer Bank",
    qris: "QRIS",
  };
  const statusMap: Record<
    OrderRow["paymentStatus"],
    { label: string; cls: string }
  > = {
    unpaid: {
      label: method === "cod" ? "Bayar di Tempat" : "Belum Upload Bukti",
      cls: method === "cod" ? "badge-ghost" : "badge-warning",
    },
    waiting_verification: { label: "Menunggu Validasi", cls: "badge-info" },
    paid: { label: "Lunas", cls: "badge-success" },
    rejected: { label: "Bukti Ditolak", cls: "badge-error" },
  };
  const info = statusMap[status] ?? { label: status, cls: "badge-ghost" };

  return (
    <>
      <span className="badge badge-outline badge-xs gap-1 font-semibold">
        <CreditCard className="h-2.5 w-2.5" />
        {methodLabel[method] ?? method}
      </span>
      <span className={`badge badge-soft badge-xs font-bold ${info.cls}`}>
        {info.label}
      </span>
    </>
  );
}

export function OrderCard({
  order,
  nowMs,
  copiedTracking,
  uploadingOrderId,
  onCopyResi,
  onUploadPaymentProof,
  onConfirmDelivered,
  onOpenCancel,
  onOpenReturn,
  onOpenReview,
  onRefresh,
  onMessage,
}: OrderCardProps) {
  return (
    <article className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-200 bg-base-200/40 px-5 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-neutral px-2.5 py-1 font-mono text-xs font-extrabold text-neutral-content">
            #{order.id}
          </span>
          <StatusBadge status={order.status} />
          <PaymentBadges
            method={order.paymentMethod}
            status={order.paymentStatus}
          />
          {order.voucherCode && (
            <span className="badge badge-soft badge-success badge-xs gap-1 font-mono font-bold">
              <TicketPercent className="h-3 w-3" />
              {order.voucherCode} (&minus;
              {formatCurrency(order.discountAmount ?? 0)})
            </span>
          )}
        </div>
        <span className="text-xs font-medium text-base-content/55">
          {formatDate(order.createdAt)}
        </span>
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        <OrderStatusStepper status={order.status} />

        <div className="divide-y divide-base-200">
          {order.items.map((item) => {
            const existingReview = order.reviews?.find(
              (r) => r.productId === item.productId
            );
            const displayName =
              item.productName || item.product?.name || "Produk";
            const thumb = item.product?.imageUrl;

            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-base-200 bg-base-200/70 p-1.5">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={displayName}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <Package className="h-5 w-5 text-base-content/30" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-base-content">
                      {displayName}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-base-content/60">
                      {item.variantName && (
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                          {item.variantName}
                        </span>
                      )}
                      <span className="font-semibold">
                        &times; {item.quantity}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {order.status === "completed" && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReview({
                          orderId: order.id,
                          productId: item.productId,
                          productName: displayName,
                          rating: existingReview?.rating ?? 5,
                          comment: existingReview?.comment ?? "",
                        })
                      }
                      className={`btn btn-xs h-8 gap-1 rounded-full px-3 font-bold ${
                        existingReview
                          ? "btn-ghost bg-warning/10 text-warning"
                          : "btn-outline btn-primary"
                      }`}
                    >
                      {existingReview ? (
                        <>
                          <Star className="h-3 w-3 fill-current" />
                          {existingReview.rating}/5 (Edit)
                        </>
                      ) : (
                        <>
                          <MessageSquarePlus className="h-3 w-3" />
                          Beri Ulasan
                        </>
                      )}
                    </button>
                  )}
                  <span className="text-sm font-extrabold tabular-nums">
                    {formatCurrency(item.totalPrice)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <OrderPaymentSection
          order={order}
          nowMs={nowMs}
          uploadingOrderId={uploadingOrderId}
          onUploadPaymentProof={onUploadPaymentProof}
          onRefresh={onRefresh}
        />

        {(order.courier ||
          order.trackingNumber ||
          order.shippingServiceLabel) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-primary/6 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Truck className="h-4 w-4 text-primary" />
              {order.shippingServiceLabel && (
                <span className="font-bold text-base-content">
                  {order.shippingServiceLabel}
                  {order.shippingWeightGrams
                    ? ` (${formatWeight(order.shippingWeightGrams)})`
                    : ""}
                </span>
              )}
              {(order.courier || order.trackingNumber) && (
                <>
                  {order.shippingServiceLabel && (
                    <span className="text-base-content/30">&bull;</span>
                  )}
                  <span className="text-base-content/70">Ekspedisi:</span>
                  <span className="font-extrabold">{order.courier || "-"}</span>
                </>
              )}
              {order.trackingNumber && (
                <>
                  <span className="text-base-content/30">&bull;</span>
                  <span className="text-base-content/70">Resi:</span>
                  <span className="font-mono font-extrabold text-primary">
                    {order.trackingNumber}
                  </span>
                </>
              )}
            </div>

            {order.trackingNumber && (
              <button
                type="button"
                onClick={() => onCopyResi(order.trackingNumber!)}
                className="btn btn-ghost btn-xs gap-1 rounded-full bg-base-100"
              >
                {copiedTracking === order.trackingNumber ? (
                  <>
                    <Check className="h-3 w-3 text-success" />
                    Resi Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Salin Resi
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {order.returnRequest && (
          <OrderReturnSection
            orderId={order.id}
            returnRequest={order.returnRequest}
            onRefresh={onRefresh}
            onMessage={onMessage}
          />
        )}

        {order.statusHistory && order.statusHistory.length > 0 && (
          <details className="rounded-2xl bg-base-200/50 px-4 py-2.5 text-xs">
            <summary className="flex cursor-pointer items-center gap-1.5 font-bold text-base-content/75">
              <Clock className="h-3.5 w-3.5 text-primary" />
              Log Riwayat Pesanan ({order.statusHistory.length})
            </summary>
            <ol className="mt-3 space-y-2.5 border-l-2 border-primary/30 pl-3.5">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold capitalize text-base-content">
                      {STATUS_LABELS[h.status]?.label ?? h.status}
                    </span>
                    <span className="text-[11px] text-base-content/50">
                      {formatDate(h.createdAt)}
                    </span>
                  </div>
                  {h.note && <p className="text-base-content/70">{h.note}</p>}
                </li>
              ))}
            </ol>
          </details>
        )}

        {order.buyerNote && (
          <div className="rounded-2xl border border-base-200 bg-base-200/40 px-4 py-2.5 text-xs text-base-content/75">
            <span className="font-bold text-base-content">
              Catatan Pembeli:
            </span>{" "}
            {order.buyerNote}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-200 pt-3.5">
          <p className="flex max-w-xl items-start gap-1.5 text-xs text-base-content/60">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{order.shippingAddress}</span>
          </p>

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <div className="text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-base-content/50">
                Total Pesanan
              </span>
              <span className="text-base font-extrabold text-primary tabular-nums">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/orders/${order.id}/invoice`}
                target="_blank"
                className="btn btn-ghost btn-sm gap-1.5 rounded-full border border-base-300 px-3 font-bold"
              >
                <FileText className="h-3.5 w-3.5" />
                Invoice
              </Link>

              {order.status === "pending" &&
                (order.paymentMethod === "cod" ||
                  order.paymentStatus === "unpaid" ||
                  order.paymentStatus === "rejected") && (
                  <button
                    type="button"
                    onClick={() => onOpenCancel(order)}
                    className="btn btn-outline btn-error btn-sm gap-1.5 rounded-full px-3.5 font-bold"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Batalkan
                  </button>
                )}

              {(order.status === "delivered" || order.status === "completed") &&
                !order.returnRequest && (
                  <button
                    type="button"
                    onClick={() => onOpenReturn(order)}
                    className="btn btn-outline btn-sm gap-1.5 rounded-full border-base-300 px-3.5 font-bold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Ajukan Retur
                  </button>
                )}

              {order.status === "delivered" && (
                <button
                  type="button"
                  onClick={() => onConfirmDelivered(order.id)}
                  className="btn btn-success btn-sm gap-1.5 rounded-full px-4 font-bold text-success-content shadow-xs"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Pesanan Diterima
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
