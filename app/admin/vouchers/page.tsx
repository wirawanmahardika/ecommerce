"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import type { PaginationMeta } from "@/src/shared/ui/PaginationBar";
import { useToast } from "@/src/shared/ui/ToastProvider";
import type { VoucherRow } from "./_components/admin-vouchers.contract";
import VouchersTable from "./_components/VouchersTable";
import VoucherFormModal from "./_components/VoucherFormModal";

export default function AdminVouchersPage() {
  const { toast } = useToast();
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<VoucherRow | null>(null);
  const [deleting, setDeleting] = useState(false);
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
    setModalOpen(true);
  };

  const openEdit = (v: VoucherRow) => {
    setEditing(v);
    setModalOpen(true);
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
    setDeleting(true);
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
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">Kelola Voucher &amp; Promo</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Buat kode diskon persentase atau nominal dengan batas minimal
            belanja dan kuota.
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

      <VouchersTable
        vouchers={vouchers}
        meta={meta}
        loading={loading}
        onPageChange={setPage}
        onToggleActive={handleToggleActive}
        onEdit={openEdit}
        onDelete={setPendingDelete}
      />

      {modalOpen && (
        <VoucherFormModal
          key={editing?.id ?? "new"}
          editing={editing}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            loadVouchers();
          }}
        />
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={`Hapus Voucher ${pendingDelete?.code}?`}
        description="Voucher yang dihapus tidak dapat digunakan lagi. Riwayat pesanan lama tetap menyimpan snapshot kode voucher."
        confirmLabel="Hapus Voucher"
        confirmTone="error"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
