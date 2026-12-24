"use client";

import { FormEvent, useState } from "react";
import { X } from "lucide-react";
import { useToast } from "@/src/shared/ui/ToastProvider";
import {
  EMPTY_VOUCHER_FORM,
  toDateInputValue,
  type VoucherFormState,
  type VoucherRow,
} from "./admin-vouchers.contract";

interface VoucherFormModalProps {
  editing: VoucherRow | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function VoucherFormModal({
  editing,
  onClose,
  onSaved,
}: VoucherFormModalProps) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<VoucherFormState>(
    editing
      ? {
          code: editing.code,
          description: editing.description ?? "",
          discountType: editing.discountType,
          discountValue: String(editing.discountValue),
          minOrderAmount: String(editing.minOrderAmount),
          maxDiscountAmount:
            editing.maxDiscountAmount != null
              ? String(editing.maxDiscountAmount)
              : "",
          usageLimit:
            editing.usageLimit != null ? String(editing.usageLimit) : "",
          perUserLimit:
            editing.perUserLimit != null ? String(editing.perUserLimit) : "",
          startsAt: toDateInputValue(editing.startsAt),
          expiresAt: toDateInputValue(editing.expiresAt),
          isActive: editing.isActive,
        }
      : EMPTY_VOUCHER_FORM
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || null,
        discountType: form.discountType,
        discountValue: parseInt(form.discountValue, 10),
        minOrderAmount: parseInt(form.minOrderAmount || "0", 10),
        maxDiscountAmount: form.maxDiscountAmount.trim()
          ? parseInt(form.maxDiscountAmount, 10)
          : null,
        usageLimit: form.usageLimit.trim()
          ? parseInt(form.usageLimit, 10)
          : null,
        perUserLimit: form.perUserLimit.trim()
          ? parseInt(form.perUserLimit, 10)
          : null,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        expiresAt: form.expiresAt
          ? new Date(form.expiresAt).toISOString()
          : null,
        isActive: form.isActive,
      };

      const url = editing ? `/api/vouchers/${editing.id}` : "/api/vouchers";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menyimpan voucher", "error");
        return;
      }

      toast(
        editing
          ? `Voucher ${payload.code} diperbarui`
          : `Voucher ${payload.code} berhasil dibuat`,
        "success"
      );
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-lg">
        <div className="flex items-center justify-between border-b border-base-200 pb-3">
          <h3 className="text-lg font-bold">
            {editing ? `Edit Voucher ${editing.code}` : "Tambah Voucher Baru"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-square btn-sm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs">Kode Voucher</legend>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
                placeholder="HEMAT20"
                className="input input-bordered input-sm w-full font-mono uppercase"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs">Tipe Diskon</legend>
              <select
                value={form.discountType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    discountType: e.target.value as "percentage" | "fixed",
                  })
                }
                className="select select-bordered select-sm w-full"
              >
                <option value="percentage">Persentase (%)</option>
                <option value="fixed">Nominal Tetap (Rp)</option>
              </select>
            </fieldset>
          </div>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs">
              Deskripsi (Opsional)
            </legend>
            <input
              type="text"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Diskon spesial akhir pekan"
              className="input input-bordered input-sm w-full"
            />
          </fieldset>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs">
                Nilai Diskon ({form.discountType === "percentage" ? "%" : "Rp"})
              </legend>
              <input
                type="number"
                required
                min={1}
                max={form.discountType === "percentage" ? 100 : undefined}
                value={form.discountValue}
                onChange={(e) =>
                  setForm({ ...form, discountValue: e.target.value })
                }
                className="input input-bordered input-sm w-full"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs">
                Minimal Belanja (Rp)
              </legend>
              <input
                type="number"
                min={0}
                value={form.minOrderAmount}
                onChange={(e) =>
                  setForm({ ...form, minOrderAmount: e.target.value })
                }
                className="input input-bordered input-sm w-full"
              />
            </fieldset>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {form.discountType === "percentage" && (
              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">
                  Maks. Potongan (Rp, Opsional)
                </legend>
                <input
                  type="number"
                  min={1}
                  value={form.maxDiscountAmount}
                  onChange={(e) =>
                    setForm({ ...form, maxDiscountAmount: e.target.value })
                  }
                  placeholder="Contoh: 50000"
                  className="input input-bordered input-sm w-full"
                />
              </fieldset>
            )}

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs">
                Kuota Global (Opsional)
              </legend>
              <input
                type="number"
                min={1}
                value={form.usageLimit}
                onChange={(e) =>
                  setForm({ ...form, usageLimit: e.target.value })
                }
                placeholder="Kosongkan = tanpa batas"
                className="input input-bordered input-sm w-full"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs">
                Batas per Akun (Opsional)
              </legend>
              <input
                type="number"
                min={1}
                value={form.perUserLimit}
                onChange={(e) =>
                  setForm({ ...form, perUserLimit: e.target.value })
                }
                placeholder="Contoh: 1 (kosongkan = tanpa batas)"
                className="input input-bordered input-sm w-full"
              />
            </fieldset>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs">
                Mulai Berlaku (Opsional)
              </legend>
              <input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                className="input input-bordered input-sm w-full"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs">
                Kedaluwarsa (Opsional)
              </legend>
              <input
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) =>
                  setForm({ ...form, expiresAt: e.target.value })
                }
                className="input input-bordered input-sm w-full"
              />
            </fieldset>
          </div>

          <label className="label cursor-pointer justify-start gap-2.5 p-0">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="checkbox checkbox-primary checkbox-sm"
            />
            <span className="text-sm font-medium">Voucher aktif</span>
          </label>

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
              disabled={saving}
              className="btn btn-primary btn-sm"
            >
              {saving ? "Menyimpan..." : "Simpan Voucher"}
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop bg-black/40" onClick={onClose} />
    </div>
  );
}
