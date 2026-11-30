"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";

interface BrandRow {
  id: number;
  name: string;
  slug: string;
  logoUrl: string | null;
}

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BrandRow | null>(null);
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");

  const load = useCallback(() => {
    fetch("/api/brands")
      .then((r) => r.json())
      .then((j) => setBrands(j.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setLogoUrl("/img/nike.png");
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

    if (res.ok) {
      setModalOpen(false);
      load();
    } else {
      const json = await res.json();
      alert(json.message ?? "Gagal menyimpan brand");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus brand ini?")) return;
    await fetch(`/api/brands/${id}`, { method: "DELETE" });
    load();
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
          className="btn btn-primary gap-2"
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
                <img
                  src={b.logoUrl || "/img/nike.png"}
                  alt={b.name}
                  className="h-14 w-14 rounded-box bg-base-200 object-contain p-1.5"
                />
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
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b.id)}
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
                {editing ? "Edit Brand" : "Tambah Brand"}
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
                <legend className="fieldset-legend text-xs">Nama Brand</legend>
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
                  Logo Brand (Upload ke S3 atau URL)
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
                      fd.append("folder", "brands");
                      const res = await fetch("/api/upload", {
                        method: "POST",
                        body: fd,
                      });
                      const json = await res.json();
                      if (res.ok && json.data?.url) {
                        setLogoUrl(json.data.url);
                      } else {
                        alert(json.message ?? "Gagal upload ke S3");
                      }
                    }}
                    className="file-input file-input-bordered file-input-primary file-input-xs w-full"
                  />
                  <input
                    type="text"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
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
