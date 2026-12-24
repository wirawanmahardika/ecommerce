"use client";

import { useState } from "react";
import { ExternalLink, RotateCcw } from "lucide-react";
import { useToast } from "@/src/shared/ui/ToastProvider";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { OrderReturnRow, OrderRow } from "./admin-orders.contract";

interface OrderReturnPanelProps {
  order: OrderRow;
  onUpdated: (returnRequest: OrderReturnRow) => void;
  onReload: () => void;
}

export default function OrderReturnPanel({
  order,
  onUpdated,
  onReload,
}: OrderReturnPanelProps) {
  const { toast } = useToast();
  const returnRequest = order.returnRequest;
  const [returnNoteInput, setReturnNoteInput] = useState("");
  const [refundAmountInput, setRefundAmountInput] = useState(
    returnRequest ? String(returnRequest.refundAmount) : ""
  );
  const [restoreReturnStock, setRestoreReturnStock] = useState(
    returnRequest?.type === "return_refund"
  );
  const [updatingReturn, setUpdatingReturn] = useState(false);

  if (!returnRequest) return null;

  const submitReturnDecision = async (
    nextStatus: "approved" | "rejected" | "refunded"
  ) => {
    setUpdatingReturn(true);
    try {
      const parsedRefund =
        nextStatus === "refunded" && refundAmountInput.trim()
          ? Number(refundAmountInput)
          : undefined;
      const res = await fetch(`/api/orders/${order.id}/return`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          adminNote: returnNoteInput.trim() || null,
          ...(nextStatus === "refunded"
            ? {
                ...(parsedRefund !== undefined && !Number.isNaN(parsedRefund)
                  ? { refundAmount: parsedRefund }
                  : {}),
                restoreStock: restoreReturnStock,
              }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const fallback =
          nextStatus === "approved"
            ? "Gagal menyetujui retur"
            : nextStatus === "rejected"
              ? "Gagal menolak retur"
              : "Gagal menandai refund selesai";
        toast(json.message ?? fallback, "error");
        return;
      }
      if (nextStatus === "approved") {
        toast(`Retur pesanan #${order.id} disetujui`, "success");
      } else if (nextStatus === "rejected") {
        toast(`Retur pesanan #${order.id} ditolak`, "info");
      } else {
        toast(`Refund pesanan #${order.id} ditandai selesai`, "success");
      }
      setReturnNoteInput("");
      onUpdated(json.data);
      onReload();
    } finally {
      setUpdatingReturn(false);
    }
  };

  return (
    <div className="rounded-box border border-warning/40 bg-warning/8 p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-base-content">
          <RotateCcw className="h-3.5 w-3.5 text-warning" />
          Pengajuan Retur / Refund
        </div>
        <span
          className={`badge badge-sm font-bold ${
            returnRequest.status === "refunded"
              ? "badge-success"
              : returnRequest.status === "approved"
                ? "badge-info"
                : returnRequest.status === "rejected"
                  ? "badge-error"
                  : "badge-warning"
          }`}
        >
          {returnRequest.status === "requested"
            ? "Menunggu"
            : returnRequest.status === "approved"
              ? "Disetujui"
              : returnRequest.status === "refunded"
                ? "Refund Selesai"
                : "Ditolak"}
        </span>
      </div>
      <p>
        <span className="text-base-content/60">Jenis:</span>{" "}
        <strong>
          {returnRequest.type === "return_refund"
            ? "Retur Barang & Refund"
            : "Refund Dana Saja"}
        </strong>
      </p>
      <p>
        <span className="text-base-content/60">Alasan:</span>{" "}
        <strong>{returnRequest.reason}</strong>
      </p>
      <p className="text-base-content/80">{returnRequest.description}</p>
      <p>
        <span className="text-base-content/60">Nominal Refund:</span>{" "}
        <strong className="tabular-nums">
          {formatCurrency(returnRequest.refundAmount)}
        </strong>
        {returnRequest.stockRestored && (
          <span className="badge badge-success badge-soft badge-xs ml-2">
            Stok Dikembalikan
          </span>
        )}
      </p>
      {returnRequest.items && returnRequest.items.length > 0 && (
        <div className="rounded-lg bg-base-100/80 p-2 space-y-0.5">
          <p className="font-bold text-base-content/70">Item Retur:</p>
          {returnRequest.items.map((ri) => (
            <p key={ri.orderItemId}>
              • {ri.productName}
              {ri.variantName ? ` (${ri.variantName})` : ""} × {ri.quantity} (
              {formatCurrency(ri.refundSubtotal)})
            </p>
          ))}
        </div>
      )}
      {returnRequest.refundBankName && (
        <p>
          <span className="text-base-content/60">Rekening Tujuan Refund:</span>{" "}
          <strong>
            {returnRequest.refundBankName} — {returnRequest.refundAccountNumber}
            {returnRequest.refundAccountHolder
              ? ` a.n. ${returnRequest.refundAccountHolder}`
              : ""}
          </strong>
        </p>
      )}
      {returnRequest.returnTrackingNumber && (
        <p>
          <span className="text-base-content/60">
            Resi Pengembalian Pembeli:
          </span>{" "}
          <strong className="font-mono">
            {returnRequest.returnCourier} • {returnRequest.returnTrackingNumber}
          </strong>
        </p>
      )}
      {returnRequest.evidenceUrl && (
        <a
          href={returnRequest.evidenceUrl}
          target="_blank"
          rel="noreferrer"
          className="link link-primary inline-flex items-center gap-1 font-semibold"
        >
          Lihat foto bukti pembeli
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
      {returnRequest.adminNote && (
        <p className="text-base-content/80">
          <span className="font-semibold">Catatan Admin:</span>{" "}
          {returnRequest.adminNote}
        </p>
      )}

      {(returnRequest.status === "requested" ||
        returnRequest.status === "approved") && (
        <div className="space-y-2 border-t border-base-300/60 pt-2.5">
          <input
            type="text"
            value={returnNoteInput}
            onChange={(e) => setReturnNoteInput(e.target.value)}
            placeholder="Catatan keputusan retur/refund (opsional)..."
            className="input input-bordered input-xs w-full bg-base-100"
          />
          <div className="flex flex-wrap gap-2">
            {returnRequest.status === "requested" && (
              <>
                <button
                  type="button"
                  disabled={updatingReturn}
                  onClick={() => submitReturnDecision("approved")}
                  className="btn btn-info btn-xs flex-1 gap-1"
                >
                  Setujui Retur
                </button>
                <button
                  type="button"
                  disabled={updatingReturn}
                  onClick={() => submitReturnDecision("rejected")}
                  className="btn btn-error btn-outline btn-xs flex-1 gap-1"
                >
                  Tolak Retur
                </button>
              </>
            )}
            {returnRequest.status === "approved" && (
              <div className="w-full space-y-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold text-base-content/70">
                      Nominal Final Refund (Rp)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={order.totalAmount}
                      value={refundAmountInput}
                      onChange={(e) => setRefundAmountInput(e.target.value)}
                      className="input input-bordered input-xs w-full bg-base-100 tabular-nums"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 self-end pb-1">
                    <input
                      type="checkbox"
                      checked={restoreReturnStock}
                      onChange={(e) => setRestoreReturnStock(e.target.checked)}
                      className="checkbox checkbox-xs checkbox-success"
                    />
                    <span className="text-[11px] font-semibold">
                      Kembalikan stok ke inventori
                    </span>
                  </label>
                </div>
                <button
                  type="button"
                  disabled={updatingReturn}
                  onClick={() => submitReturnDecision("refunded")}
                  className="btn btn-success btn-xs w-full gap-1"
                >
                  Tandai Refund Selesai
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
