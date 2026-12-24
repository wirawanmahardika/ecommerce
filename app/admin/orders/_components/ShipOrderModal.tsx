"use client";

import { useState } from "react";
import { Truck, X } from "lucide-react";
import type { OrderRow } from "./admin-orders.contract";

interface ShipOrderModalProps {
  order: OrderRow;
  submitting: boolean;
  onConfirm: (payload: { courier: string; trackingNumber: string }) => void;
  onClose: () => void;
}

export default function ShipOrderModal({
  order,
  submitting,
  onConfirm,
  onClose,
}: ShipOrderModalProps) {
  const [courier, setCourier] = useState(order.courier || "JNE");
  const [trackingNumber, setTrackingNumber] = useState(
    order.trackingNumber || ""
  );

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-md">
        <div className="flex items-center justify-between border-b border-base-200 pb-3">
          <div className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-bold">Kirim Pesanan #{order.id}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-square btn-sm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onConfirm({ courier, trackingNumber });
          }}
          className="mt-4 space-y-4"
        >
          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs">
              Kurir Pengiriman
            </legend>
            <select
              value={courier}
              onChange={(e) => setCourier(e.target.value)}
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
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="Contoh: JNE123456789ID"
              className="input input-bordered input-sm w-full font-mono"
            />
          </fieldset>

          <div className="modal-action">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || !trackingNumber.trim()}
              className="btn btn-primary btn-sm"
            >
              {submitting ? "Menyimpan..." : "Konfirmasi Pengiriman"}
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop bg-black/40" onClick={onClose} />
    </div>
  );
}
