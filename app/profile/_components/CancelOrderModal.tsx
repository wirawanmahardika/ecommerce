"use client";

import { useState } from "react";
import type { OrderRow } from "./profile.contract";

interface CancelOrderModalProps {
  order: OrderRow;
  onClose: () => void;
  onCancelled: (message: string) => void;
}

export function CancelOrderModal({
  order,
  onClose,
  onCancelled,
}: CancelOrderModalProps) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setCancelling(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Gagal membatalkan pesanan");
        return;
      }
      onCancelled(
        `Pesanan #${order.id} berhasil dibatalkan. Stok produk dan kuota voucher dikembalikan otomatis.`
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-md rounded-3xl p-6">
        <h3 className="text-lg font-extrabold">
          Batalkan Pesanan #{order.id}?
        </h3>
        <p className="mt-2 text-sm text-base-content/70">
          Pesanan akan dibatalkan dan tidak dapat dikembalikan. Stok produk
          serta kuota voucher (jika ada) akan dipulihkan otomatis.
        </p>
        {error && (
          <div className="alert alert-error alert-soft mt-3 rounded-xl py-2 text-xs font-semibold">
            <span>{error}</span>
          </div>
        )}
        <div className="modal-action">
          <button
            type="button"
            disabled={cancelling}
            onClick={onClose}
            className="btn btn-ghost btn-sm rounded-full"
          >
            Kembali
          </button>
          <button
            type="button"
            disabled={cancelling}
            onClick={handleConfirm}
            className="btn btn-error btn-sm rounded-full px-5 font-bold"
          >
            {cancelling ? "Membatalkan..." : "Ya, Batalkan Pesanan"}
          </button>
        </div>
      </div>
      <div
        className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
        onClick={() => !cancelling && onClose()}
      />
    </div>
  );
}
