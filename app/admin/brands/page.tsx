"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import ConfirmModal from "@/src/components/admin/ConfirmModal";
import ImageUploadField from "@/src/components/admin/ImageUploadField";
import { useToast } from "@/src/components/admin/ToastProvider";

interface BrandRow {
  id: number;
  name: string;
  slug: string;
  logoUrl: string | null;
}

export default function AdminBrandsPage() {
  const { toast } = useToast();
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BrandRow | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BrandRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  const load = useCallback(() => {
    fetch("/api/brands")
      .then((r) => r.json())
      .then((j) => setBrands(j.data ?? []))
      .catch(() => toast("Gagal memuat daftar brand", "error"));
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setLogoUrl("");
    setModalOpen(true);
  };

  const openEdit = (b: BrandRow) => {
    setEditing(b);
    setName(b.name);
    setLogoUrl(b.logoUrl ?? "");
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = editing
        ? await fetch(`/api/brands/${editing.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, logoUrl: logoUrl || null }),
          })
        : await fetch("/api/brands", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, logoUrl: logoUrl || null }),
          });

      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menyimpan brand", "error");
        return;
      }

      toast(
        editing ? "Brand berhasil diperbarui" : "Brand berhasil ditambahkan",
        "success"
      );
      setModalOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/brands/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menghapus brand", "error");
        return;
      }
      toast(`Brand "${pendingDelete.name}" dihapus`, "success");
      load();
    } finally {
      setSaving(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kelola Brand</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Atur daftar brand partner toko Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-primary btn-sm gap-2"
        >
          <Plus className="h-4 w-4" />
          Tambah Brand
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {brands.map((b) => (
          <div key={b.id} className="card card-border bg-base-100 shadow-sm">
            <div className="card-body flex-row items-center justify-between p-4">
              <div className="flex items-center gap-3">
                {b.logoUrl ? (
                  <img
                    src={b.logoUrl}
                    alt={b.name}
                    className="h-14 w-14 rounded-box bg-base-200 object-contain p-1.5"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-box bg-base-200 text-base-content/30">
                    <Tag className="h-6 w-6" />
                  </div>
                )}
                <div>
                  <h3 className="font-semibold capitalize">{b.name}</h3>
                  <p className="text-xs text-base-content/50">#{b.id}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(b)}
                  className="btn btn-outline btn-square btn-xs border-base-300"
                  aria-label={`Edit ${b.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(b)}
                  className="btn btn-outline btn-error btn-square btn-xs"
                  aria-label={`Hapus ${b.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="mb-4 flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">
                {editing ? "Edit Brand" : "Tambah Brand"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label text-xs font-semibold">Nama Brand</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input input-bordered input-sm w-full"
                />
              </div>

              <ImageUploadField
                folder="brands"
                label="Logo Brand"
                value={logoUrl}
                onChange={setLogoUrl}
              />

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
                  {saving && <span className="loading loading-spinner loading-xs" />}
                  Simpan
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
        title={`Hapus Brand "${pendingDelete?.name}"?`}
        description="Brand yang masih memiliki produk tidak dapat dihapus."
        confirmLabel="Ya, Hapus"
        confirmTone="error"
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
