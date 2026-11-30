"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { formatCurrency } from "@/src/lib/utils";

interface ProductRow {
  id: number;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  isFeatured: boolean;
  brandId: number;
  categoryId: number;
  brandName: string | null;
  categoryName: string | null;
}

interface Option {
  id: number;
  name: string;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [brands, setBrands] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [brandId, setBrandId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);

  const loadAll = useCallback(() => {
    fetch("/api/products")
      .then((r) => r.json())
      .then((j) => setProducts(j.data ?? []))
      .catch(() => {});
    fetch("/api/brands")
      .then((r) => r.json())
      .then((j) => setBrands(j.data ?? []))
      .catch(() => {});
    fetch("/api/categories")
      .then((r) => r.json())
      .then((j) => setCategories(j.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setBrandId(brands[0]?.id ? String(brands[0].id) : "");
    setCategoryId(categories[0]?.id ? String(categories[0].id) : "");
    setPrice("");
    setStock("");
    setImageUrl("/img/shoes1.png");
    setIsFeatured(false);
    setModalOpen(true);
  };

  const openEdit = (p: ProductRow) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description ?? "");
    setBrandId(String(p.brandId));
    setCategoryId(String(p.categoryId));
    setPrice(String(p.price));
    setStock(String(p.stock));
    setImageUrl(p.imageUrl ?? "");
    setIsFeatured(p.isFeatured);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      description,
      brandId: Number(brandId),
      categoryId: Number(categoryId),
      price: Number(price),
      stock: Number(stock),
      imageUrl: imageUrl || null,
      isFeatured,
    };

    const res = editing
      ? await fetch(`/api/products/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

    if (res.ok) {
      setModalOpen(false);
      loadAll();
    } else {
      const json = await res.json();
      alert(json.message ?? "Gagal menyimpan produk");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Hapus produk ini?")) return;
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Kelola Produk</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Tambah, ubah, dan kelola stok produk toko.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-primary gap-2"
        >
          <Plus className="h-4 w-4" />
          Tambah Produk
        </button>
      </div>

      <div className="card card-border overflow-x-auto bg-base-100 shadow-sm">
        <table className="table">
          <thead className="bg-base-200">
            <tr>
              <th>Produk</th>
              <th>Brand / Kategori</th>
              <th>Harga</th>
              <th>Stok</th>
              <th className="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-base-200/50">
                <td>
                  <div className="flex items-center gap-3">
                    <img
                      src={p.imageUrl || "/img/shoes1.png"}
                      alt={p.name}
                      className="h-12 w-12 rounded-box bg-base-200 object-contain p-1"
                    />
                    <div>
                      <p className="font-semibold">{p.name}</p>
                      {p.isFeatured && (
                        <span className="badge badge-soft badge-warning badge-xs font-semibold">
                          ★ Featured
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="text-xs text-base-content/70">
                  <span className="font-semibold text-base-content">
                    {p.brandName}
                  </span>{" "}
                  / {p.categoryName}
                </td>
                <td className="font-semibold">{formatCurrency(p.price)}</td>
                <td>
                  <span
                    className={`badge badge-soft badge-sm font-semibold ${
                      p.stock > 0 ? "badge-success" : "badge-error"
                    }`}
                  >
                    {p.stock}
                  </span>
                </td>
                <td className="text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="btn btn-outline btn-square btn-xs border-base-300"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="btn btn-outline btn-error btn-square btn-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <dialog open className="modal modal-open">
          <div className="modal-box max-w-lg">
            <div className="mb-4 flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">
                {editing ? "Edit Produk" : "Tambah Produk"}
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
                <legend className="fieldset-legend text-xs">Nama Produk</legend>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input input-bordered input-sm w-full"
                />
              </fieldset>

              <div className="grid grid-cols-2 gap-3">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">Brand</legend>
                  <select
                    required
                    value={brandId}
                    onChange={(e) => setBrandId(e.target.value)}
                    className="select select-bordered select-sm w-full"
                  >
                    <option value="">Pilih Brand</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </fieldset>
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">Kategori</legend>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="select select-bordered select-sm w-full"
                  >
                    <option value="">Pilih Kategori</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </fieldset>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">
                    Harga (Rp)
                  </legend>
                  <input
                    type="number"
                    required
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="input input-bordered input-sm w-full"
                  />
                </fieldset>
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">Stok</legend>
                  <input
                    type="number"
                    required
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="input input-bordered input-sm w-full"
                  />
                </fieldset>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">
                  Gambar Produk (Upload ke S3 atau URL)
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
                      fd.append("folder", "products");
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
                    placeholder="/api/files/products/... atau /img/shoes1.png"
                    className="input input-bordered input-sm w-full"
                  />
                </div>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">Deskripsi</legend>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="textarea textarea-bordered textarea-sm w-full"
                />
              </fieldset>

              <label className="label cursor-pointer justify-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span>Tampilkan di Produk Unggulan</span>
              </label>

              <button type="submit" className="btn btn-primary btn-block">
                {editing ? "Simpan Perubahan" : "Tambah Produk"}
              </button>
            </form>
          </div>
          <div className="modal-backdrop" onClick={() => setModalOpen(false)} />
        </dialog>
      )}
    </div>
  );
}
