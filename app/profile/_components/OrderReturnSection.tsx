"use client";

import { useState } from "react";
import { ExternalLink, RotateCcw } from "lucide-react";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { OrderReturnSummary } from "./profile.contract";

interface OrderReturnSectionProps {
  orderId: number;
  returnRequest: OrderReturnSummary;
  onRefresh: () => void;
  onMessage: (message: string | null) => void;
}

export function OrderReturnSection({
  orderId,
  returnRequest,
  onRefresh,
  onMessage,
}: OrderReturnSectionProps) {
  const [courier, setCourier] = useState(returnRequest.returnCourier ?? "JNE");
  const [resi, setResi] = useState(returnRequest.returnTrackingNumber ?? "");
  const [saving, setSaving] = useState(false);

  const handleSubmitReturnTracking = async () => {
    const trimmedCourier = courier.trim();
    const trimmedResi = resi.trim();
    if (!trimmedCourier || trimmedResi.length < 3) {
      onMessage("Masukkan nama kurir dan nomor resi pengembalian (min 3 karakter)");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/return`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          returnCourier: trimmedCourier,
          returnTrackingNumber: trimmedResi,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onMessage(json.message ?? "Gagal menyimpan resi pengembalian");
        return;
      }
      onMessage("Resi pengiriman balik berhasil disimpan!");
      onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border p-4 text-xs ${
        returnRequest.status === "rejected"
          ? "border-error/35 bg-error/8"
          : returnRequest.status === "refunded"
            ? "border-success/35 bg-success/8"
            : returnRequest.status === "approved"
              ? "border-info/35 bg-info/8"
              : "border-warning/35 bg-warning/8"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-extrabold text-base-content">
          <RotateCcw className="h-3.5 w-3.5 text-primary" />
          <span>
            {returnRequest.type === "return_refund"
              ? "Pengajuan Retur & Refund"
              : "Pengajuan Refund Dana"}
          </span>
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
            ? "Menunggu Tinjauan"
            : returnRequest.status === "approved"
              ? "Disetujui"
              : returnRequest.status === "refunded"
                ? "Dana Dikembalikan"
                : "Ditolak"}
        </span>
      </div>
      <p className="mt-1.5 font-semibold text-base-content/85">
        Alasan: {returnRequest.reason}
      </p>
      <p className="mt-0.5 text-base-content/70">{returnRequest.description}</p>
      {returnRequest.items && returnRequest.items.length > 0 && (
        <div className="mt-2 space-y-1 rounded-xl bg-base-100/70 p-2.5">
          <p className="text-[11px] font-bold text-base-content/70">
            Item Diajukan Retur (Estimasi Refund:{" "}
            <span className="text-primary">
              {formatCurrency(returnRequest.refundAmount)}
            </span>
            ):
          </p>
          {returnRequest.items.map((ri) => (
            <p key={ri.orderItemId} className="text-[11px] text-base-content/75">
              • {ri.productName}
              {ri.variantName ? ` (${ri.variantName})` : ""} &times;{" "}
              {ri.quantity}
            </p>
          ))}
        </div>
      )}
      {returnRequest.refundBankName && (
        <p className="mt-1.5 text-base-content/80">
          Rekening Refund:{" "}
          <strong>
            {returnRequest.refundBankName} - {returnRequest.refundAccountNumber}
            {returnRequest.refundAccountHolder
              ? ` a.n. ${returnRequest.refundAccountHolder}`
              : ""}
          </strong>
        </p>
      )}
      {returnRequest.returnTrackingNumber && (
        <p className="mt-1.5 text-base-content/85">
          Resi Pengembalian:{" "}
          <strong>
            {returnRequest.returnCourier} • {returnRequest.returnTrackingNumber}
          </strong>
        </p>
      )}
      {returnRequest.adminNote && (
        <p className="mt-1.5 font-semibold text-base-content/85">
          Catatan Toko: {returnRequest.adminNote}
        </p>
      )}
      {returnRequest.type === "return_refund" &&
        returnRequest.status === "approved" && (
          <div className="mt-3 space-y-2 rounded-xl border border-info/30 bg-base-100 p-3">
            <p className="font-bold text-info">
              Kirim balik barang retur &amp; masukkan nomor resi:
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={courier}
                onChange={(e) => setCourier(e.target.value)}
                className="select select-bordered select-xs"
              >
                <option value="JNE">JNE</option>
                <option value="J&T Express">J&amp;T Express</option>
                <option value="SiCepat">SiCepat</option>
                <option value="AnterAja">AnterAja</option>
                <option value="Pos Indonesia">Pos Indonesia</option>
              </select>
              <input
                type="text"
                value={resi}
                onChange={(e) => setResi(e.target.value)}
                placeholder="Nomor resi pengembalian..."
                className="input input-bordered input-xs flex-1 font-mono"
              />
              <button
                type="button"
                disabled={saving}
                onClick={handleSubmitReturnTracking}
                className="btn btn-info btn-xs font-bold"
              >
                {saving ? "Menyimpan..." : "Simpan Resi"}
              </button>
            </div>
          </div>
        )}
      {returnRequest.evidenceUrl && (
        <a
          href={returnRequest.evidenceUrl}
          target="_blank"
          rel="noreferrer"
          className="link link-primary mt-2 inline-flex items-center gap-1 font-semibold"
        >
          <ExternalLink className="h-3 w-3" />
          Lihat Foto Bukti
        </a>
      )}
    </div>
  );
}
