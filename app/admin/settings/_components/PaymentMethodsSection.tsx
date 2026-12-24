"use client";

import type { Dispatch, SetStateAction } from "react";
import { Building2, Plus, QrCode, Trash2, Upload } from "lucide-react";
import type {
  BankAccountSetting,
  StoreSettingsData,
} from "@/src/shared/lib/store-settings";

interface PaymentMethodsSectionProps {
  form: StoreSettingsData;
  setForm: Dispatch<SetStateAction<StoreSettingsData>>;
  uploadingField: "logoUrl" | "heroImageUrl" | "qrisImageUrl" | null;
  onUploadImage: (
    field: "logoUrl" | "heroImageUrl" | "qrisImageUrl",
    file: File
  ) => void;
  onAddBank: () => void;
  onRemoveBank: (index: number) => void;
  onBankChange: (
    index: number,
    key: keyof BankAccountSetting,
    value: string
  ) => void;
}

export default function PaymentMethodsSection({
  form,
  setForm,
  uploadingField,
  onUploadImage,
  onAddBank,
  onRemoveBank,
  onBankChange,
}: PaymentMethodsSectionProps) {
  return (
    <>
      {/* Bank Accounts */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-info" />
            <h3 className="text-sm font-bold">Rekening Transfer Bank</h3>
          </div>
          <button
            type="button"
            onClick={onAddBank}
            className="btn btn-outline btn-xs gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Rekening
          </button>
        </div>

        {form.bankAccounts.length === 0 ? (
          <p className="rounded-box border border-dashed border-base-300 p-4 text-center text-xs text-base-content/60">
            Belum ada rekening bank. Klik &quot;Tambah Rekening&quot; untuk
            menambahkan instruksi transfer.
          </p>
        ) : (
          <div className="space-y-3">
            {form.bankAccounts.map((acc, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-3 rounded-box border border-base-300 bg-base-200/30 p-3 md:grid-cols-12 md:items-end"
              >
                <fieldset className="fieldset md:col-span-3">
                  <legend className="fieldset-legend text-xs">
                    Nama Bank *
                  </legend>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={acc.bankName}
                    onChange={(e) =>
                      onBankChange(idx, "bankName", e.target.value)
                    }
                    placeholder="BCA / Mandiri / BRI"
                    className="input input-bordered input-sm w-full"
                  />
                </fieldset>
                <fieldset className="fieldset md:col-span-4">
                  <legend className="fieldset-legend text-xs">
                    Nomor Rekening *
                  </legend>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={acc.accountNumber}
                    onChange={(e) =>
                      onBankChange(idx, "accountNumber", e.target.value)
                    }
                    placeholder="1234-5678-90"
                    className="input input-bordered input-sm w-full font-mono"
                  />
                </fieldset>
                <fieldset className="fieldset md:col-span-4">
                  <legend className="fieldset-legend text-xs">
                    Atas Nama *
                  </legend>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={acc.accountHolder}
                    onChange={(e) =>
                      onBankChange(idx, "accountHolder", e.target.value)
                    }
                    placeholder="Nama Pemilik Rekening"
                    className="input input-bordered input-sm w-full"
                  />
                </fieldset>
                <div className="flex justify-end md:col-span-1">
                  <button
                    type="button"
                    onClick={() => onRemoveBank(idx)}
                    className="btn btn-ghost btn-square btn-sm text-error hover:bg-error/10"
                    title="Hapus rekening"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* QRIS */}
      <div className="space-y-4 border-t border-base-200 pt-4">
        <div className="flex items-center gap-2">
          <QrCode className="h-4 w-4 text-secondary" />
          <h3 className="text-sm font-bold">Pembayaran QRIS</h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Nama Merchant QRIS</legend>
            <input
              type="text"
              maxLength={160}
              value={form.qrisMerchantName}
              onChange={(e) =>
                setForm((p) => ({ ...p, qrisMerchantName: e.target.value }))
              }
              placeholder="TokoSedia Official"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">NMID QRIS</legend>
            <input
              type="text"
              maxLength={80}
              value={form.qrisNmid}
              onChange={(e) =>
                setForm((p) => ({ ...p, qrisNmid: e.target.value }))
              }
              placeholder="ID1026001234567"
              className="input input-bordered w-full font-mono"
            />
          </fieldset>

          <div className="md:col-span-2">
            <label className="label text-xs font-semibold text-base-content">
              Gambar Barcode QRIS (Opsional)
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-4 rounded-box border border-base-300 bg-base-200/40 p-4">
              {form.qrisImageUrl ? (
                <img
                  src={form.qrisImageUrl}
                  alt="QRIS Merchant"
                  className="h-28 w-28 rounded-box border border-base-300 bg-white object-contain p-1.5"
                />
              ) : (
                <div className="flex h-28 w-28 flex-col items-center justify-center rounded-box border border-dashed border-base-300 bg-base-100 text-xs text-base-content/40">
                  <QrCode className="h-8 w-8" />
                  <span className="mt-1">Belum ada</span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn btn-outline btn-sm gap-2">
                  <Upload className="h-4 w-4" />
                  {uploadingField === "qrisImageUrl"
                    ? "Mengunggah..."
                    : "Unggah Gambar QRIS"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingField !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onUploadImage("qrisImageUrl", file);
                      e.target.value = "";
                    }}
                  />
                </label>
                {form.qrisImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({ ...p, qrisImageUrl: null }))
                    }
                    className="btn btn-ghost btn-sm text-error"
                  >
                    Hapus QRIS
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
