"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, TicketPercent, Trash2, X } from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import PaginationBar, {
  PaginationMeta,
} from "@/src/shared/ui/PaginationBar";
import { useToast } from "@/src/shared/ui/ToastProvider";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";

interface VoucherRow {
  id: number;
  code: string;
  description: string | null;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  isActive: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

interface VoucherFormState {
  code: string;
  description: string;
  discountType: "percentage" | "fixed";
  discountValue: string;
  minOrderAmount: string;
  maxDiscountAmount: string;
  usageLimit: string;
  perUserLimit: string;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
}

const EMPTY_FORM: VoucherFormState = {
  code: "",
  description: "",
  discountType: "percentage",
  discountValue: "10",
  minOrderAmount: "0",
  maxDiscountAmount: "",
  usageLimit: "",
  perUserLimit: "1",
  startsAt: "",
  expiresAt: "",
  isActive: true,
};

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16);
}

export default function AdminVouchersPage() {
  const { toast } = useToast();
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VoucherRow | null>(null);
  const [form, setForm] = useState<VoucherFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<VoucherRow | null>(null);

  const loadVouchers = useCallback(() => {
    fetch(`/api/vouchers?page=${page}&limit=15`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setVouchers(j.data);
        if (j?.meta) setMeta(j.meta);
      })
      .catch(() => toast("Gagal memuat data voucher", "error"))
      .finally(() => setLoading(false));
  }, [page, toast]);

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (v: VoucherRow) => {
    setEditing(v);
    setForm({
      code: v.code,
      description: v.description ?? "",
      discountType: v.discountType,
      discountValue: String(v.discountValue),
      minOrderAmount: String(v.minOrderAmount),
      maxDiscountAmount:
        v.maxDiscountAmount != null ? String(v.maxDiscountAmount) : "",
      usageLimit: v.usageLimit != null ? String(v.usageLimit) : "",
      perUserLimit: v.perUserLimit != null ? String(v.perUserLimit) : "",
      startsAt: toDateInputValue(v.startsAt),
      expiresAt: toDateInputValue(v.expiresAt),
      isActive: v.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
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
      setModalOpen(false);
      loadVouchers();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (v: VoucherRow) => {
    const res = await fetch(`/api/vouchers/${v.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !v.isActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.message ?? "Gagal mengubah status voucher", "error");
      return;
    }
    toast(
      `Voucher ${v.code} ${!v.isActive ? "diaktifkan" : "dinonaktifkan"}`,
      "success"
    );
    loadVouchers();
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/vouchers/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menghapus voucher", "error");
        return;
      }
      toast(`Voucher ${pendingDelete.code} dihapus`, "success");
      loadVouchers();
    } finally {
      setSaving(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">Kelola Voucher & Promo</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Buat kode diskon persentase atau nominal dengan batas minimal belanja dan kuota.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-primary btn-sm gap-2"
        >
          <Plus className="h-4 w-4" />
          Tambah Voucher
        </button>
      </div>

      <div className="card card-border bg-base-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="table">
            <thead className="bg-base-200">
              <tr>
                <th>Kode</th>
                <th>Diskon</th>
                <th>Min. Belanja</th>
                <th>Kuota</th>
                <th>Masa Berlaku</th>
                <th>Status</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map((v) => (
                <tr key={v.id} className="hover:bg-base-200/50">
                  <td>
                    <div className="flex items-center gap-2">
                      <TicketPercent className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-mono text-sm font-bold">{v.code}</p>
                        {v.description && (
                          <p className="max-w-xs truncate text-xs text-base-content/60">
                            {v.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="font-semibold text-primary">
                      {v.discountType === "percentage"
                        ? `${v.discountValue}%`
                        : formatCurrency(v.discountValue)}
                    </span>
                    {v.discountType === "percentage" &&
                      v.maxDiscountAmount != null && (
                        <p className="text-xs text-base-content/60">
                          Maks. {formatCurrency(v.maxDiscountAmount)}
                        </p>
                      )}
                  </td>
                  <td className="text-sm">
                    {v.minOrderAmount > 0
                      ? formatCurrency(v.minOrderAmount)
                      : "Tanpa minimal"}
                  </td>
                  <td className="font-mono text-xs">
                    <p>
                      {v.usedCount} / {v.usageLimit ?? "∞"}
                    </p>
                    <p className="text-[11px] text-base-content/55">
                      Maks/akun: {v.perUserLimit ?? "∞"}
                    </p>
                  </td>
                  <td className="text-xs text-base-content/60">
                    {v.expiresAt ? (
                      <span>s/d {formatDate(v.expiresAt)}</span>
                    ) : (
                      <span>Selamanya</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(v)}
                      className={`badge badge-sm cursor-pointer font-semibold ${
                        v.isActive
                          ? "badge-soft badge-success"
                          : "badge-soft badge-ghost"
                      }`}
                    >
                      {v.isActive ? "Aktif" : "Nonaktif"}
                    </button>
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(v)}
                        className="btn btn-outline btn-xs btn-square border-base-300"
                        aria-label={`Edit ${v.code}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(v)}
                        className="btn btn-outline btn-error btn-xs btn-square"
                        aria-label={`Hapus ${v.code}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!loading && vouchers.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-base-content/50"
                  >
                    Belum ada voucher. Klik &quot;Tambah Voucher&quot; untuk membuat promo pertama.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <span className="loading loading-spinner loading-md text-primary" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar meta={meta} onPageChange={setPage} />
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-lg">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">
                {editing ? `Edit Voucher ${editing.code}` : "Tambah Voucher Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
                <legend className="fieldset-legend text-xs">Deskripsi (Opsional)</legend>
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
                    onChange={(e) =>
                      setForm({ ...form, startsAt: e.target.value })
                    }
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
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span className="text-sm font-medium">Voucher aktif</span>
              </label>

              <div className="modal-action">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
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
          <div
            className="modal-backdrop bg-black/40"
            onClick={() => setModalOpen(false)}
          />
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={`Hapus Voucher ${pendingDelete?.code}?`}
        description="Voucher yang dihapus tidak dapat digunakan lagi. Riwayat pesanan lama tetap menyimpan snapshot kode voucher."
        confirmLabel="Hapus Voucher"
        confirmTone="error"
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
