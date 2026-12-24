"use client";

import { AlertCircle, Clock, ExternalLink, Upload } from "lucide-react";
import { formatBankAccountsSummary } from "@/src/shared/lib/store-settings";
import {
  formatCurrency,
  formatDate,
  formatRemainingPaymentTime,
} from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import type { OrderRow } from "./profile.contract";

interface OrderPaymentSectionProps {
  order: OrderRow;
  nowMs: number;
  uploadingOrderId: number | null;
  onUploadPaymentProof: (orderId: number, file: File) => void;
  onRefresh: () => void;
}

export function OrderPaymentSection({
  order,
  nowMs,
  uploadingOrderId,
  onUploadPaymentProof,
  onRefresh,
}: OrderPaymentSectionProps) {
  const { settings } = useStoreSettings();

  if (order.paymentMethod !== "transfer" && order.paymentMethod !== "qris") {
    return null;
  }

  const showDeadline =
    order.status === "pending" &&
    (order.paymentStatus === "unpaid" || order.paymentStatus === "rejected") &&
    Boolean(order.paymentExpiresAt);

  const remaining =
    showDeadline && order.paymentExpiresAt
      ? formatRemainingPaymentTime(order.paymentExpiresAt, nowMs)
      : null;

  return (
    <div
      className={`rounded-2xl border p-4 text-xs ${
        order.paymentStatus === "rejected" || remaining?.expired
          ? "border-error/35 bg-error/8"
          : order.paymentStatus === "unpaid" && order.status === "pending"
            ? "border-warning/35 bg-warning/8"
            : "border-base-200 bg-base-200/45"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="font-extrabold text-base-content">
            {order.paymentMethod === "transfer"
              ? `Transfer Bank (${formatBankAccountsSummary(settings.bankAccounts)})`
              : `QRIS ${settings.qrisMerchantName || settings.storeName}`}
          </p>
          {order.paymentStatus === "unpaid" && order.status === "pending" && (
            <p className="text-base-content/70">
              Unggah bukti pembayaran sebesar{" "}
              <strong className="tabular-nums">
                {formatCurrency(order.totalAmount)}
              </strong>{" "}
              agar pesanan segera diproses admin.
            </p>
          )}
          {remaining && order.paymentExpiresAt && (
            <p
              className={`flex items-center gap-1.5 font-semibold ${
                remaining.expired || remaining.isUrgent
                  ? "text-error"
                  : "text-warning"
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              {remaining.expired ? (
                <span>
                  Batas waktu pembayaran telah berakhir. Pesanan akan dibatalkan
                  otomatis.
                </span>
              ) : (
                <span>
                  Batas bayar: {formatDate(order.paymentExpiresAt)} (
                  {remaining.label})
                </span>
              )}
            </p>
          )}
          {order.paymentStatus === "rejected" && order.paymentNote && (
            <p className="flex items-center gap-1.5 font-bold text-error">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              Catatan Admin: {order.paymentNote}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {order.paymentProofUrl && (
            <a
              href={order.paymentProofUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-xs h-8 gap-1 rounded-full border border-base-300 bg-base-100 px-3"
            >
              <ExternalLink className="h-3 w-3" />
              Lihat Bukti
            </a>
          )}

          {order.status === "pending" &&
            (order.paymentStatus === "unpaid" ||
              order.paymentStatus === "rejected") &&
            (remaining?.expired ? (
              <button
                type="button"
                onClick={onRefresh}
                className="btn btn-outline btn-error btn-xs h-8 rounded-full px-4 font-bold"
              >
                Muat Ulang Status
              </button>
            ) : (
              <label className="btn btn-primary btn-xs h-8 cursor-pointer gap-1.5 rounded-full px-4 font-bold">
                <Upload className="h-3.5 w-3.5" />
                {uploadingOrderId === order.id
                  ? "Mengunggah..."
                  : order.paymentStatus === "rejected"
                    ? "Unggah Ulang Bukti"
                    : "Upload Bukti Bayar"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingOrderId === order.id}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onUploadPaymentProof(order.id, file);
                    }
                    e.target.value = "";
                  }}
                />
              </label>
            ))}
        </div>
      </div>
    </div>
  );
}
