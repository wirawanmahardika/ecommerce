"use client";

import { useState } from "react";
import {
  Banknote,
  Building2,
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  QrCode,
  X,
} from "lucide-react";
import type { StoreSettingsData } from "@/src/shared/lib/store-settings";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { PaymentMethod } from "./cart.contract";

interface CartPaymentSectionProps {
  paymentMethod: PaymentMethod;
  total: number;
  settings: StoreSettingsData;
  paymentProofUrl: string;
  uploadingProof: boolean;
  onSelectPaymentMethod: (method: PaymentMethod) => void;
  onUploadProof: (file: File) => void;
  onClearProof: () => void;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  title: string;
  subtitle: string;
  icon: typeof Banknote;
  tone: string;
}> = [
  {
    id: "cod",
    title: "COD (Bayar di Tempat)",
    subtitle: "Bayar tunai langsung ke kurir saat paket tiba",
    icon: Banknote,
    tone: "text-success bg-success/12",
  },
  {
    id: "transfer",
    title: "Transfer Bank",
    subtitle: "Transfer manual ke rekening resmi toko",
    icon: Building2,
    tone: "text-info bg-info/12",
  },
  {
    id: "qris",
    title: "QRIS Instan",
    subtitle: "Scan via m-banking atau e-wallet pilihanmu",
    icon: QrCode,
    tone: "text-primary bg-primary/12",
  },
];

export default function CartPaymentSection({
  paymentMethod,
  total,
  settings,
  paymentProofUrl,
  uploadingProof,
  onSelectPaymentMethod,
  onUploadProof,
  onClearProof,
}: CartPaymentSectionProps) {
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);

  const handleCopyAccount = (accountNumber: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(accountNumber).catch(() => {});
      setCopiedAccount(accountNumber);
      setTimeout(() => setCopiedAccount(null), 1800);
    }
  };

  return (
    <section className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
      <div className="flex items-center gap-3 border-b border-base-200 px-6 py-4">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral text-xs font-extrabold text-neutral-content">
          4
        </span>
        <h2 className="text-base font-extrabold">Metode Pembayaran</h2>
      </div>

      <div className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {PAYMENT_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = paymentMethod === opt.id;
            return (
              <label
                key={opt.id}
                className={`relative flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                  active
                    ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                    : "border-base-300 bg-base-100 hover:border-primary/45"
                }`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  checked={active}
                  onChange={() => onSelectPaymentMethod(opt.id)}
                  className="sr-only"
                />
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${opt.tone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-content">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-sm font-extrabold">{opt.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-base-content/60">
                    {opt.subtitle}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        {paymentMethod === "transfer" && (
          <div className="space-y-3 rounded-2xl border border-info/25 bg-info/6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-info">
                Rekening Tujuan Transfer
              </span>
              <span className="text-xs font-bold text-base-content tabular-nums">
                Nominal: {formatCurrency(total)}
              </span>
            </div>

            {settings.bankAccounts.length > 0 ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {settings.bankAccounts.map((acc, idx) => {
                  const isCopied = copiedAccount === acc.accountNumber;
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-xl border border-base-300 bg-base-100 p-3.5 shadow-2xs"
                    >
                      <div className="min-w-0">
                        <span className="badge badge-soft badge-info badge-xs font-bold">
                          {acc.bankName}
                        </span>
                        <p className="mt-1 font-mono text-sm font-extrabold text-base-content">
                          {acc.accountNumber}
                        </p>
                        <p className="truncate text-xs text-base-content/60">
                          a.n. {acc.accountHolder}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyAccount(acc.accountNumber)}
                        className="btn btn-ghost btn-xs shrink-0 gap-1 rounded-lg border border-base-300"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3 text-success" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Salin
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-base-content/70">
                Silakan hubungi admin toko untuk konfirmasi nomor rekening
                tujuan.
              </p>
            )}
          </div>
        )}

        {paymentMethod === "qris" && (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-primary/25 bg-primary/6 p-5 sm:flex-row">
            {settings.qrisImageUrl ? (
              <div className="shrink-0 rounded-2xl border border-base-300 bg-white p-3 shadow-xs">
                <img
                  src={settings.qrisImageUrl}
                  alt="Kode QRIS"
                  className="h-40 w-40 object-contain"
                />
              </div>
            ) : (
              <div className="flex h-32 w-32 shrink-0 flex-col items-center justify-center rounded-2xl border border-dashed border-primary/40 bg-base-100 text-primary">
                <QrCode className="h-10 w-10" />
                <span className="mt-1 text-[10px] font-bold">QRIS Toko</span>
              </div>
            )}
            <div className="space-y-1.5 text-center sm:text-left">
              <span className="badge badge-soft badge-primary badge-xs font-bold">
                QRIS National Standard
              </span>
              <h3 className="text-base font-extrabold">
                {settings.qrisMerchantName || settings.storeName}
              </h3>
              {settings.qrisNmid && (
                <p className="font-mono text-xs text-base-content/60">
                  NMID: {settings.qrisNmid}
                </p>
              )}
              <p className="text-xs leading-relaxed text-base-content/75">
                Pindai kode QR melalui aplikasi m-banking atau e-wallet Anda
                dengan nominal tepat{" "}
                <strong className="text-primary tabular-nums">
                  {formatCurrency(total)}
                </strong>
                .
              </p>
            </div>
          </div>
        )}

        {(paymentMethod === "transfer" || paymentMethod === "qris") && (
          <div className="space-y-2.5 rounded-2xl border border-dashed border-base-300 bg-base-200/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-base-content">
                Lampiran Bukti Pembayaran (Opsional saat ini)
              </span>
              <span className="text-[11px] text-base-content/60">
                Unggah sekarang atau maksimal{" "}
                <strong className="text-base-content">
                  {settings.paymentExpiryHours} jam
                </strong>{" "}
                di Pesanan Saya (otomatis batal jika melewati batas)
              </span>
            </div>

            {paymentProofUrl ? (
              <div className="flex items-center gap-3.5 rounded-xl border border-base-300 bg-base-100 p-3">
                <img
                  src={paymentProofUrl}
                  alt="Bukti pembayaran"
                  className="h-16 w-16 rounded-xl border border-base-200 object-cover"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-bold text-success">
                    Bukti pembayaran siap dikirim
                  </p>
                  <a
                    href={paymentProofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    Pratinjau gambar penuh
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <button
                  type="button"
                  onClick={onClearProof}
                  className="btn btn-ghost btn-circle btn-sm text-error"
                  aria-label="Hapus bukti bayar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-base-300 bg-base-100 px-4 py-5 text-center transition hover:border-primary hover:bg-primary/4">
                <ImagePlus className="h-6 w-6 text-primary" />
                <span className="text-xs font-bold">
                  {uploadingProof
                    ? "Mengunggah bukti pembayaran..."
                    : "Klik untuk memilih foto / tangkapan layar bukti bayar"}
                </span>
                <span className="text-[11px] text-base-content/50">
                  Format JPG, PNG, atau WebP
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingProof}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadProof(file);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
