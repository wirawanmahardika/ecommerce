"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";

interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  imageUrl: string | null;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const load = useCallback(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((j) => setCategories(j.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setImageUrl("/img/shoes1.png");
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryRow) => {
    setEditing(cat);
    setName(cat.name);
    setImageUrl(cat.imageUrl ?? "");
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = editing
      ? await fetch(`/api/categories/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, imageUrl: imageUrl || null }),
        })
      : await fetch("/api/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, imageUrl: imageUrl || null }),
        });

    if (res.ok) {
      setModalOpen(false);
      load();
    } else {
      const json = await res.json();
      alert(json.message ?? "Gagal menyimpan kategori");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus kategori ini?")) return;
    await fetch(`/api/categories/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Kelola Kategori</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Atur kategori produk di toko Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-primary gap-2"
        >
          <Plus className="h-4 w-4" />
          Tambah Kategori
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => (
          <div key={c.id} className="card card-border bg-base-100 shadow-sm">
            <div className="card-body flex-row items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <img
                  src={c.imageUrl || "/img/shoes1.png"}
                  alt={c.name}
                  className="h-14 w-14 rounded-box bg-base-200 object-contain p-1.5"
                />
                <div>
                  <h3 className="font-semibold capitalize">{c.name}</h3>
                  <p className="text-xs text-base-content/50">#{c.id}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(c)}
                  className="btn btn-outline btn-square btn-xs border-base-300"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(c.id)}
                  className="btn btn-outline btn-error btn-square btn-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <dialog open className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="mb-4 flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">
                {editing ? "Edit Kategori" : "Tambah Kategori"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">
                  Nama Kategori
                </legend>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input input-bordered input-sm w-full"
                />
              </fieldset>
              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">
                  Gambar Kategori (Upload ke S3 atau URL)
                </legend>
                <div className="space-y-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const fd = new FormData();
                      fd.append("file", file);
                      fd.append("folder", "categories");
                      const res = await fetch("/api/upload", {
                        method: "POST",
                        body: fd,
                      });
                      const json = await res.json();
                      if (res.ok && json.data?.url) {
                        setImageUrl(json.data.url);
                      } else {
                        alert(json.message ?? "Gagal upload ke S3");
                      }
                    }}
                    className="file-input file-input-bordered file-input-primary file-input-xs w-full"
                  />
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="input input-bordered input-sm w-full"
                  />
                </div>
              </fieldset>
              <button type="submit" className="btn btn-primary btn-block">
                Simpan
              </button>
            </form>
          </div>
          <div className="modal-backdrop" onClick={() => setModalOpen(false)} />
        </dialog>
      )}
    </div>
  );
}
