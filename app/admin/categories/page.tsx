"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { FolderTree, Package, Pencil, Plus, Trash2, X } from "lucide-react";
import ConfirmModal from "@/src/components/admin/ConfirmModal";
import ImageUploadField from "@/src/components/admin/ImageUploadField";
import { useToast } from "@/src/components/admin/ToastProvider";

interface CategoryRow {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  imageUrl: string | null;
}

export default function AdminCategoriesPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CategoryRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [parentId, setParentId] = useState("");

  const load = useCallback(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((j) => setCategories(j.data ?? []))
      .catch(() => toast("Gagal memuat kategori", "error"));
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const openCreate = () => {
    setEditing(null);
    setName("");
    setImageUrl("");
    setParentId("");
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryRow) => {
    setEditing(cat);
    setName(cat.name);
    setImageUrl(cat.imageUrl ?? "");
    setParentId(cat.parentId ? String(cat.parentId) : "");
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        imageUrl: imageUrl || null,
        parentId: parentId ? Number(parentId) : null,
      };

      const res = editing
        ? await fetch(`/api/categories/${editing.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menyimpan kategori", "error");
        return;
      }

      toast(
        editing ? "Kategori berhasil diperbarui" : "Kategori berhasil ditambahkan",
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
      const res = await fetch(`/api/categories/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menghapus kategori", "error");
        return;
      }
      toast(`Kategori "${pendingDelete.name}" dihapus`, "success");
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
          <h1 className="text-2xl font-bold">Kelola Kategori</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Atur kategori dan sub-kategori hierarkis produk di toko Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-primary btn-sm gap-2"
        >
          <Plus className="h-4 w-4" />
          Tambah Kategori
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => {
          const parentName = c.parentId ? categoryNameMap.get(c.parentId) : null;
          return (
            <div key={c.id} className="card card-border bg-base-100 shadow-sm">
              <div className="card-body flex-row items-center justify-between p-4">
                <div className="flex items-center gap-3 min-w-0">
                  {c.imageUrl ? (
                    <img
                      src={c.imageUrl}
                      alt={c.name}
                      className="h-14 w-14 shrink-0 rounded-box bg-base-200 object-contain p-1.5"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-box bg-base-200 text-base-content/30">
                      <Package className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold capitalize">{c.name}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-base-content/50">
                      <span>#{c.id}</span>
                      {parentName && (
                        <span className="badge badge-soft badge-xs gap-1">
                          <FolderTree className="h-2.5 w-2.5" />
                          {parentName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    className="btn btn-outline btn-square btn-xs border-base-300"
                    aria-label={`Edit ${c.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(c)}
                    className="btn btn-outline btn-error btn-square btn-xs"
                    aria-label={`Hapus ${c.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">
                {editing ? "Edit Kategori" : "Tambah Kategori"}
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
              <div>
                <label className="label text-xs font-semibold">
                  Nama Kategori
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input input-bordered input-sm w-full"
                />
              </div>

              <div>
                <label className="label text-xs font-semibold">
                  Kategori Induk (Opsional)
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="select select-bordered select-sm w-full"
                >
                  <option value="">-- Kategori Utama (Root) --</option>
                  {categories
                    .filter((c) => c.id !== editing?.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              <ImageUploadField
                folder="categories"
                label="Gambar Kategori"
                value={imageUrl}
                onChange={setImageUrl}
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
        title={`Hapus Kategori "${pendingDelete?.name}"?`}
        description="Kategori yang masih memiliki produk tidak dapat dihapus."
        confirmLabel="Ya, Hapus"
        confirmTone="error"
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
