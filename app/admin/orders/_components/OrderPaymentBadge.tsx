"use client";

import { Clock } from "lucide-react";
import { formatRemainingPaymentTime } from "@/src/shared/lib/utils";
import type { OrderRow } from "./admin-orders.contract";

interface OrderPaymentBadgeProps {
  order: OrderRow;
}

const METHOD_LABEL: Record<OrderRow["paymentMethod"], string> = {
  cod: "COD",
  transfer: "Transfer",
  qris: "QRIS",
};

export default function OrderPaymentBadge({ order }: OrderPaymentBadgeProps) {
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
        {METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod}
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
}
