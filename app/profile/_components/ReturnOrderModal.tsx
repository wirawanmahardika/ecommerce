"use client";

import { useState } from "react";
import { ExternalLink, Upload, X } from "lucide-react";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { OrderRow } from "./profile.contract";

interface ReturnOrderModalProps {
  order: OrderRow;
  defaultAccountHolder: string;
  onClose: () => void;
  onSubmitted: (message: string) => void;
}

export function ReturnOrderModal({
  order,
  defaultAccountHolder,
  onClose,
  onSubmitted,
}: ReturnOrderModalProps) {
  const [returnType, setReturnType] = useState<"return_refund" | "refund_only">(
    "return_refund"
  );
  const [returnReason, setReturnReason] = useState("Barang rusak / cacat");
  const [returnDescription, setReturnDescription] = useState("");
  const [returnEvidenceUrl, setReturnEvidenceUrl] = useState<string | null>(
    null
  );
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);
  const [refundBankName, setRefundBankName] = useState("");
  const [refundAccountNumber, setRefundAccountNumber] = useState("");
  const [refundAccountHolder, setRefundAccountHolder] =
    useState(defaultAccountHolder);
  const [returnItemQtyMap, setReturnItemQtyMap] = useState<
    Record<number, number>
  >(() => {
    const init: Record<number, number> = {};
    for (const it of order.items) {
      init[it.id] = it.quantity;
    }
    return init;
  });

  const handleUploadEvidence = async (file: File) => {
    setReturnError(null);
    setUploadingEvidence(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "returns");
      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setReturnError(json.message ?? "Gagal mengunggah foto bukti");
        return;
      }
      setReturnEvidenceUrl(json.data.url);
    } catch {
      setReturnError("Gagal mengunggah foto bukti");
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReturnError(null);
    const selectedReturnItems = Object.entries(returnItemQtyMap)
      .filter(([, qty]) => qty > 0)
      .map(([orderItemId, quantity]) => ({
        orderItemId: Number(orderItemId),
        quantity,
      }));
    if (selectedReturnItems.length === 0) {
      setReturnError("Pilih minimal 1 item produk untuk diajukan retur/refund");
      return;
    }
    if (returnDescription.trim().length < 10) {
      setReturnError("Jelaskan kendala minimal 10 karakter");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: returnType,
          reason: returnReason,
          description: returnDescription.trim(),
          evidenceUrl: returnEvidenceUrl,
          items: selectedReturnItems,
          refundBankName: refundBankName.trim() || null,
          refundAccountNumber: refundAccountNumber.trim() || null,
          refundAccountHolder: refundAccountHolder.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setReturnError(json.message ?? "Gagal mengirim pengajuan retur");
        return;
      }
      onSubmitted(
        `Pengajuan retur/refund untuk pesanan #${order.id} berhasil dikirim.`
      );
    } catch {
      setReturnError("Terjadi kesalahan jaringan");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-h-[90vh] max-w-lg overflow-y-auto rounded-3xl p-6">
        <div className="flex items-center justify-between border-b border-base-200 pb-3">
          <div>
            <h3 className="text-base font-extrabold">
              Ajukan Retur / Refund (#{order.id})
            </h3>
            <p className="text-xs text-base-content/60">
              Nilai pesanan:{" "}
              <strong className="tabular-nums">
                {formatCurrency(order.totalAmount)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-circle btn-sm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2 rounded-2xl border border-base-300 bg-base-200/40 p-3">
            <span className="block text-xs font-bold text-base-content">
              Pilih Item &amp; Jumlah yang Diajukan Retur
            </span>
            <div className="space-y-2">
              {order.items.map((item) => {
                const qty = returnItemQtyMap[item.id] ?? 0;
                const checked = qty > 0;
                const displayName =
                  item.productName || item.product?.name || "Produk";
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-base-100 p-2.5 text-xs"
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setReturnItemQtyMap((prev) => ({
                            ...prev,
                            [item.id]: e.target.checked ? item.quantity : 0,
                          }))
                        }
                        className="checkbox checkbox-primary checkbox-xs"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-bold">{displayName}</p>
                        {item.variantName && (
                          <p className="text-[11px] text-primary">
                            {item.variantName}
                          </p>
                        )}
                      </div>
                    </label>
                    {checked && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-base-content/60">
                          Qty:
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={item.quantity}
                          value={qty}
                          onChange={(e) => {
                            const val = Math.max(
                              1,
                              Math.min(
                                item.quantity,
                                Number(e.target.value) || 1
                              )
                            );
                            setReturnItemQtyMap((prev) => ({
                              ...prev,
                              [item.id]: val,
                            }));
                          }}
                          className="input input-bordered input-xs w-14 text-center font-bold"
                        />
                        <span className="text-[11px] text-base-content/50">
                          / {item.quantity}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Jenis Pengajuan
            </legend>
            <select
              value={returnType}
              onChange={(e) =>
                setReturnType(
                  e.target.value as "return_refund" | "refund_only"
                )
              }
              className="select select-bordered select-sm w-full rounded-xl"
            >
              <option value="return_refund">
                Kembalikan Barang &amp; Refund Dana
              </option>
              <option value="refund_only">Refund Dana Saja</option>
            </select>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Alasan Kendala
            </legend>
            <select
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              className="select select-bordered select-sm w-full rounded-xl"
            >
              <option value="Barang rusak / cacat">Barang rusak / cacat</option>
              <option value="Barang tidak sesuai pesanan">
                Barang tidak sesuai pesanan
              </option>
              <option value="Ukuran / varian salah">
                Ukuran / varian salah
              </option>
              <option value="Barang kurang / tidak lengkap">
                Barang kurang / tidak lengkap
              </option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Detail Kendala *
            </legend>
            <textarea
              rows={3}
              required
              minLength={10}
              maxLength={1000}
              value={returnDescription}
              onChange={(e) => setReturnDescription(e.target.value)}
              placeholder="Ceritakan kondisi barang yang diterima secara jelas..."
              className="textarea textarea-bordered w-full rounded-xl text-sm"
            />
          </fieldset>

          <div className="space-y-2 rounded-2xl border border-base-300 bg-base-200/35 p-3">
            <span className="block text-xs font-bold text-base-content">
              Rekening / E-Wallet Tujuan Refund (Opsional)
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={refundBankName}
                onChange={(e) => setRefundBankName(e.target.value)}
                placeholder="Bank / E-Wallet (BCA, GoPay)"
                className="input input-bordered input-xs w-full rounded-lg"
              />
              <input
                type="text"
                value={refundAccountNumber}
                onChange={(e) => setRefundAccountNumber(e.target.value)}
                placeholder="No. Rekening / HP"
                className="input input-bordered input-xs w-full rounded-lg font-mono"
              />
              <input
                type="text"
                value={refundAccountHolder}
                onChange={(e) => setRefundAccountHolder(e.target.value)}
                placeholder="Atas Nama"
                className="input input-bordered input-xs w-full rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-base-content/80">
              Foto Bukti (Opsional)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn btn-outline btn-xs h-8 cursor-pointer gap-1.5 rounded-full px-3">
                <Upload className="h-3.5 w-3.5" />
                {uploadingEvidence
                  ? "Mengunggah..."
                  : returnEvidenceUrl
                    ? "Ganti Foto"
                    : "Unggah Foto"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingEvidence}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) handleUploadEvidence(file);
                  }}
                />
              </label>
              {returnEvidenceUrl && (
                <a
                  href={returnEvidenceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link link-primary inline-flex items-center gap-1 text-xs font-semibold"
                >
                  <ExternalLink className="h-3 w-3" />
                  Lihat Foto
                </a>
              )}
            </div>
          </div>

          {returnError && (
            <div className="alert alert-error alert-soft rounded-xl py-2 text-xs font-semibold">
              <span>{returnError}</span>
            </div>
          )}

          <div className="modal-action mt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm rounded-full"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingEvidence}
              className="btn btn-primary btn-sm rounded-full px-5 font-bold"
            >
              {submitting ? "Mengirim..." : "Kirim Pengajuan"}
            </button>
          </div>
        </form>
      </div>
      <div
        className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
        onClick={onClose}
      />
    </div>
  );
}
