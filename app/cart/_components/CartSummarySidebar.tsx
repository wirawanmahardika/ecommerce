"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CreditCard, Lock, TicketPercent, X } from "lucide-react";
import type { ShippingOptionQuote } from "@/src/shared/lib/shipping";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { AppliedVoucher, PaymentMethod } from "./cart.contract";

interface CartSummarySidebarProps {
  selectedCount: number;
  hasSelectedItems: boolean;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  selectedShipping: ShippingOptionQuote;
  paymentMethod: PaymentMethod;
  paymentProofUrl: string;
  buyerNote: string;
  appliedVoucher: AppliedVoucher | null;
  whatsappVerified: boolean;
  errorMsg: string | null;
  checkingOut: boolean;
  uploadingProof: boolean;
  onChangeBuyerNote: (note: string) => void;
  onAppliedVoucherChange: (voucher: AppliedVoucher | null) => void;
  onClearError: () => void;
  onCheckout: () => void;
}

export default function CartSummarySidebar({
  selectedCount,
  hasSelectedItems,
  subtotal,
  discountAmount,
  shippingFee,
  total,
  selectedShipping,
  paymentMethod,
  paymentProofUrl,
  buyerNote,
  appliedVoucher,
  whatsappVerified,
  errorMsg,
  checkingOut,
  uploadingProof,
  onChangeBuyerNote,
  onAppliedVoucherChange,
  onClearError,
  onCheckout,
}: CartSummarySidebarProps) {
  const [voucherInput, setVoucherInput] = useState("");
  const [applyingVoucher, setApplyingVoucher] = useState(false);
  const [voucherMsg, setVoucherMsg] = useState<string | null>(null);

  const handleApplyVoucher = async () => {
    setVoucherMsg(null);
    onClearError();
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setVoucherMsg("Masukkan kode voucher terlebih dahulu");
      return;
    }

    setApplyingVoucher(true);
    try {
      const res = await fetch("/api/vouchers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const json = await res.json();
      if (!res.ok) {
        onAppliedVoucherChange(null);
        setVoucherMsg(json.message ?? "Voucher tidak valid");
        return;
      }
      onAppliedVoucherChange(json.data);
      setVoucherInput(json.data.code);
    } finally {
      setApplyingVoucher(false);
    }
  };

  const handleRemoveVoucher = () => {
    onAppliedVoucherChange(null);
    setVoucherInput("");
    setVoucherMsg(null);
  };
  return (
    <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
      <div className="rounded-3xl border border-base-300/85 bg-base-100 p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-base-content/60">
          <TicketPercent className="h-4 w-4 text-primary" />
          <span>Voucher Promo</span>
        </div>

        {appliedVoucher ? (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-success/35 bg-success/10 px-3.5 py-3">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm font-extrabold text-success">
                  {appliedVoucher.code}
                </span>
                <span className="badge badge-success badge-xs font-bold">
                  Aktif
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-base-content/75 tabular-nums">
                Hemat {formatCurrency(discountAmount)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRemoveVoucher}
              className="btn btn-ghost btn-circle btn-xs"
              aria-label="Lepas voucher"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              value={voucherInput}
              onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
              placeholder="KODE PROMO"
              className="input input-bordered input-sm h-10 flex-1 rounded-xl font-mono text-xs font-bold uppercase"
            />
            <button
              type="button"
              disabled={applyingVoucher}
              onClick={handleApplyVoucher}
              className="btn btn-neutral btn-sm h-10 rounded-xl px-4 font-bold"
            >
              {applyingVoucher ? "..." : "Pakai"}
            </button>
          </div>
        )}
        {voucherMsg && (
          <p className="mt-2 text-xs font-medium text-error">{voucherMsg}</p>
        )}
      </div>

      <div className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-sm">
        <h2 className="text-base font-extrabold">Ringkasan Pembayaran</h2>

        <fieldset className="fieldset mt-3">
          <legend className="fieldset-legend text-xs font-bold">
            Catatan untuk Penjual (Opsional)
          </legend>
          <textarea
            rows={2}
            maxLength={500}
            value={buyerNote}
            onChange={(e) => onChangeBuyerNote(e.target.value)}
            placeholder="Contoh: Bungkus kado, atau warna cadangan hitam jika habis..."
            className="textarea textarea-bordered textarea-sm w-full rounded-xl text-xs"
          />
        </fieldset>

        <div className="mt-4 space-y-2.5 text-sm">
          <div className="flex items-center justify-between text-base-content/70">
            <span>Subtotal ({selectedCount} barang)</span>
            <span className="font-semibold tabular-nums">
              {formatCurrency(subtotal)}
            </span>
          </div>

          {discountAmount > 0 && (
            <div className="flex items-center justify-between font-semibold text-success">
              <span>Diskon ({appliedVoucher?.code})</span>
              <span className="tabular-nums">
                &minus;{formatCurrency(discountAmount)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-base-content/70">
            <span>
              Ongkir ({selectedShipping.serviceName} &bull;{" "}
              {selectedShipping.chargeableKg} kg)
            </span>
            <span
              className={`font-semibold tabular-nums ${
                shippingFee === 0 ? "text-success" : ""
              }`}
            >
              {shippingFee === 0 ? "Gratis" : formatCurrency(shippingFee)}
            </span>
          </div>

          <div className="flex items-center justify-between text-base-content/70">
            <span>Metode Bayar</span>
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-base-content">
              <CreditCard className="h-3.5 w-3.5 text-primary" />
              {paymentMethod === "cod"
                ? "COD"
                : paymentMethod === "transfer"
                  ? "Transfer Bank"
                  : "QRIS"}
            </span>
          </div>

          <div className="my-2 border-t border-dashed border-base-300 pt-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-extrabold">Total Tagihan</span>
              <span className="text-2xl font-extrabold tracking-tight text-primary tabular-nums">
                {formatCurrency(total)}
              </span>
            </div>
          </div>
        </div>

        {!whatsappVerified && (
          <div
            role="alert"
            className="alert alert-warning alert-soft mt-4 flex flex-col items-start gap-2.5 rounded-2xl text-xs font-semibold"
          >
            <span>
              Nomor WhatsApp Anda belum terverifikasi. Verifikasi WhatsApp
              melalui OTP terlebih dahulu untuk melanjutkan transaksi.
            </span>
            <Link
              href="/profile?tab=account"
              className="btn btn-warning btn-xs rounded-full font-bold"
            >
              Verifikasi WhatsApp Sekarang
            </Link>
          </div>
        )}

        {errorMsg && (
          <div className="alert alert-error alert-soft mt-4 rounded-2xl text-xs font-semibold">
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          disabled={
            checkingOut ||
            uploadingProof ||
            !hasSelectedItems ||
            !whatsappVerified
          }
          onClick={onCheckout}
          className="btn btn-primary mt-5 h-12 w-full rounded-2xl font-bold shadow-md shadow-primary/20"
        >
          {checkingOut ? (
            <>
              <span className="loading loading-spinner loading-xs" />
              Memproses Pesanan...
            </>
          ) : paymentMethod === "cod" ? (
            <>
              Buat Pesanan (COD)
              <ArrowRight className="h-4 w-4" />
            </>
          ) : paymentProofUrl ? (
            <>
              Buat Pesanan &amp; Kirim Bukti
              <ArrowRight className="h-4 w-4" />
            </>
          ) : (
            <>
              Buat Pesanan Sekarang
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-base-content/55">
          <Lock className="h-3 w-3 text-success" />
          <span>Stok &amp; kuota voucher dikunci secara atomik</span>
        </p>
      </div>
    </aside>
  );
}
