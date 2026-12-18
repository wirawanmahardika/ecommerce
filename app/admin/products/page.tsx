"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Package, Pencil, Plus, Search, Star, Trash2, X } from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import ImageUploadField from "@/src/shared/ui/ImageUploadField";
import PaginationBar, {
  PaginationMeta,
} from "@/src/shared/ui/PaginationBar";
import { useToast } from "@/src/shared/ui/ToastProvider";
import { formatCurrency } from "@/src/shared/lib/utils";

interface ProductRow {
  id: number;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  weightGrams?: number;
  imageUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
  brandId: number;
  categoryId: number;
  brandName: string | null;
  categoryName: string | null;
}

interface ProductImageForm {
  url: string;
  alt: string;
  isPrimary: boolean;
}

interface ProductVariantForm {
  id?: number;
  sku: string;
  name: string;
  price: string;
  stock: string;
  weightGrams: string;
}

interface Option {
  id: number;
  name: string;
}

export default function AdminProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [brands, setBrands] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterBrand, setFilterBrand] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ProductRow | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [brandName, setBrandName] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [weightGrams, setWeightGrams] = useState("500");
  const [imageUrl, setImageUrl] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [images, setImages] = useState<ProductImageForm[]>([]);
  const [variants, setVariants] = useState<ProductVariantForm[]>([]);

  const loadProducts = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
      includeInactive: "true",
      status: filterStatus,
    });
    if (query) params.set("q", query);
    if (filterCategory) params.set("categoryIds", filterCategory);
    if (filterBrand) params.set("brandIds", filterBrand);

    fetch(`/api/products?${params.toString()}`)
      .then((r) => r.json())
      .then((j) => {
        setProducts(j.data ?? []);
        if (j.meta) setMeta(j.meta);
      })
      .catch(() => toast("Gagal memuat daftar produk", "error"))
      .finally(() => setLoading(false));
  }, [page, query, filterCategory, filterBrand, filterStatus, toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const loadOptions = useCallback(() => {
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
    loadOptions();
  }, [loadOptions]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setBrandName("");
    setCategoryName("");
    setPrice("");
    setStock("");
    setWeightGrams("500");
    setImageUrl("");
    setIsFeatured(false);
    setIsActive(true);
    setImages([]);
    setVariants([]);
    setModalOpen(true);
  };

  const openEdit = async (p: ProductRow) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description ?? "");
    setBrandName(
      p.brandName ??
        brands.find((b) => b.id === p.brandId)?.name ??
        ""
    );
    setCategoryName(
      p.categoryName ??
        categories.find((c) => c.id === p.categoryId)?.name ??
        ""
    );
    setPrice(String(p.price));
    setStock(String(p.stock));
    setWeightGrams(String(p.weightGrams ?? 500));
    setImageUrl(p.imageUrl ?? "");
    setIsFeatured(p.isFeatured);
    setIsActive(p.isActive ?? true);
    setImages([]);
    setVariants([]);
    setModalOpen(true);

    try {
      const res = await fetch(`/api/products/${p.id}`);
      if (res.ok) {
        const json = await res.json();
        const detail = json.data;
        if (Array.isArray(detail?.images)) {
          setImages(
            detail.images.map(
              (img: { url: string; alt?: string | null; isPrimary?: boolean }) => ({
                url: img.url,
                alt: img.alt ?? "",
                isPrimary: Boolean(img.isPrimary),
              })
            )
          );
        }
        if (Array.isArray(detail?.variants)) {
          setVariants(
            detail.variants.map(
              (v: {
                id?: number;
                sku: string;
                name: string;
                price: number;
                stock: number;
                weightGrams?: number | null;
              }) => ({
                id: v.id,
                sku: v.sku,
                name: v.name,
                price: String(v.price),
                stock: String(v.stock),
                weightGrams: v.weightGrams != null ? String(v.weightGrams) : "",
              })
            )
          );
        }
      }
    } catch {
      // Fallback to basic product fields already loaded
    }
  };

  const handleToggleActive = async (p: ProductRow) => {
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.message ?? "Gagal mengubah status produk", "error");
      return;
    }
    toast(
      `Produk "${p.name}" ${!p.isActive ? "diaktifkan kembali" : "diarsipkan dari etalase"}`,
      "success"
    );
    loadProducts();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        description,
        brandName: brandName.trim(),
        categoryName: categoryName.trim(),
        price: Number(price),
        stock: Number(stock),
        weightGrams: Math.max(10, Number(weightGrams) || 500),
        imageUrl: imageUrl || null,
        isFeatured,
        isActive,
        images: images
          .filter((img) => img.url.trim().length > 0)
          .map((img, idx) => ({
            url: img.url.trim(),
            alt: img.alt.trim() || null,
            sortOrder: idx,
            isPrimary: img.isPrimary,
          })),
        variants: variants
          .filter((v) => v.sku.trim() && v.name.trim())
          .map((v) => ({
            ...(v.id != null ? { id: v.id } : {}),
            sku: v.sku.trim(),
            name: v.name.trim(),
            price: Number(v.price || 0),
            stock: Number(v.stock || 0),
            weightGrams: v.weightGrams.trim()
              ? Math.max(10, Number(v.weightGrams))
              : null,
          })),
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

      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menyimpan produk", "error");
        return;
      }

      toast(
        editing ? "Produk berhasil diperbarui" : "Produk baru ditambahkan",
        "success"
      );
      setModalOpen(false);
      loadProducts();
      loadOptions();
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(
          res.status === 409
            ? "Produk pernah dipesan sehingga tidak dapat dihapus. Gunakan toggle Status untuk mengarsipkan dari etalase."
            : json.message ?? "Gagal menghapus produk",
          "error"
        );
        return;
      }
      toast(`Produk "${pendingDelete.name}" dihapus`, "success");
      loadProducts();
    } finally {
      setSaving(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">Kelola Produk</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Kelola katalog, harga, stok, galeri gambar, dan varian SKU produk.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-primary btn-sm gap-2"
        >
          <Plus className="h-4 w-4" />
          Tambah Produk
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(searchInput.trim());
          setPage(1);
        }}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <label className="input input-bordered input-sm flex flex-1 items-center gap-2 bg-base-100">
          <Search className="h-4 w-4 text-base-content/50" />
          <input
            type="text"
            placeholder="Cari nama produk..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="grow"
          />
        </label>

        <select
          value={filterCategory}
          onChange={(e) => {
            setFilterCategory(e.target.value);
            setPage(1);
          }}
          className="select select-bordered select-sm bg-base-100 sm:w-44"
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={filterBrand}
          onChange={(e) => {
            setFilterBrand(e.target.value);
            setPage(1);
          }}
          className="select select-bordered select-sm bg-base-100 sm:w-44"
        >
          <option value="">Semua Brand</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => {
            setFilterStatus(e.target.value);
            setPage(1);
          }}
          className="select select-bordered select-sm bg-base-100 sm:w-40"
        >
          <option value="all">Semua Status</option>
          <option value="active">Aktif</option>
          <option value="inactive">Diarsipkan</option>
        </select>

        <button type="submit" className="btn btn-outline btn-sm border-base-300">
          Filter
        </button>
      </form>

      <div className="card card-border bg-base-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="table">
            <thead className="bg-base-200">
              <tr>
                <th>Produk</th>
                <th>Kategori / Brand</th>
                <th>Harga</th>
                <th>Stok</th>
                <th>Status</th>
                <th>Featured</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-base-200/50">
                  <td>
                    <div className="flex items-center gap-3">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="h-10 w-10 rounded-box bg-base-200 object-contain p-1"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-box bg-base-200 text-base-content/30">
                          <Package className="h-5 w-5" />
                        </div>
                      )}
                      <span className="font-semibold">{p.name}</span>
                    </div>
                  </td>
                  <td className="text-xs text-base-content/70">
                    <span className="badge badge-ghost badge-xs mr-1 capitalize">
                      {p.categoryName ?? "-"}
                    </span>
                    <span className="capitalize">{p.brandName ?? "-"}</span>
                  </td>
                  <td className="font-semibold">{formatCurrency(p.price)}</td>
                  <td>
                    <span
                      className={`badge badge-sm font-semibold ${
                        p.stock === 0
                          ? "badge-error"
                          : p.stock <= 5
                            ? "badge-warning badge-soft"
                            : "badge-success badge-soft"
                      }`}
                    >
                      {p.stock === 0 ? "Habis" : p.stock}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(p)}
                      title="Klik untuk mengubah status publikasi"
                      className={`badge badge-sm cursor-pointer font-semibold ${
                        p.isActive
                          ? "badge-soft badge-success"
                          : "badge-soft badge-ghost"
                      }`}
                    >
                      {p.isActive ? "Aktif" : "Arsip"}
                    </button>
                  </td>
                  <td>
                    {p.isFeatured ? (
                      <span className="badge badge-primary badge-soft badge-xs gap-1">
                        <Star className="h-3 w-3 fill-current" />
                        Featured
                      </span>
                    ) : (
                      <span className="text-xs text-base-content/40">-</span>
                    )}
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="btn btn-outline btn-square btn-xs border-base-300"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(p)}
                        className="btn btn-outline btn-error btn-square btn-xs"
                        aria-label={`Hapus ${p.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!loading && products.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-base-content/50"
                  >
                    Belum ada produk sesuai filter.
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

      {modalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-h-[90vh] max-w-2xl overflow-y-auto">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">
                {editing ? "Edit Produk" : "Tambah Produk Baru"}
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
                <label className="label text-xs font-semibold">Nama Produk</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input input-bordered input-sm w-full"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="label text-xs font-semibold">Brand</label>
                  <input
                    type="text"
                    list="brand-options"
                    required
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="Contoh: Nike, Erigo"
                    className="input input-bordered input-sm w-full"
                  />
                  <datalist id="brand-options">
                    {brands.map((b) => (
                      <option key={b.id} value={b.name} />
                    ))}
                  </datalist>
                  <p className="mt-1 text-[11px] text-base-content/50">
                    Pilih yang sudah ada atau ketik baru (otomatis dibuat).
                  </p>
                </div>
                <div>
                  <label className="label text-xs font-semibold">Kategori</label>
                  <input
                    type="text"
                    list="category-options"
                    required
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    placeholder="Contoh: Sneakers, Jaket"
                    className="input input-bordered input-sm w-full"
                  />
                  <datalist id="category-options">
                    {categories.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                  <p className="mt-1 text-[11px] text-base-content/50">
                    Pilih yang sudah ada atau ketik baru (otomatis dibuat).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="label text-xs font-semibold">
                    Harga Dasar (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="input input-bordered input-sm w-full"
                  />
                </div>
                <div>
                  <label className="label text-xs font-semibold">
                    Stok Utama
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="input input-bordered input-sm w-full"
                  />
                </div>
                <div>
                  <label className="label text-xs font-semibold">
                    Berat (gram)
                  </label>
                  <input
                    type="number"
                    required
                    min={10}
                    max={100000}
                    step={50}
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    className="input input-bordered input-sm w-full"
                  />
                </div>
              </div>

              <ImageUploadField
                folder="products"
                label="Gambar Utama Produk"
                value={imageUrl}
                onChange={setImageUrl}
              />

              <div>
                <label className="label text-xs font-semibold">Deskripsi</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="textarea textarea-bordered textarea-sm w-full"
                />
              </div>

              <div className="rounded-box border border-base-300 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-base-content/70">
                    Galeri Multi-Gambar ({images.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) => [
                        ...prev,
                        { url: "", alt: "", isPrimary: prev.length === 0 },
                      ])
                    }
                    className="btn btn-outline btn-xs border-base-300"
                  >
                    + Gambar
                  </button>
                </div>
                {images.map((img, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <ImageUploadField
                      folder="products"
                      compact
                      value={img.url}
                      onChange={(url) =>
                        setImages((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, url } : item
                          )
                        )
                      }
                    />
                    <input
                      type="text"
                      placeholder="Alt text (opsional)"
                      value={img.alt}
                      onChange={(e) =>
                        setImages((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, alt: e.target.value } : item
                          )
                        )
                      }
                      className="input input-bordered input-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="btn btn-ghost btn-xs text-error"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="rounded-box border border-base-300 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-base-content/70">
                    Varian / SKU ({variants.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => [
                        ...prev,
                        {
                          sku: "",
                          name: "",
                          price: price || "0",
                          stock: stock || "0",
                          weightGrams: "",
                        },
                      ])
                    }
                    className="btn btn-outline btn-xs border-base-300"
                  >
                    + Varian
                  </button>
                </div>
                {variants.length > 0 && (
                  <p className="text-[11px] text-base-content/55">
                    Total stok produk otomatis disinkronkan dari jumlah stok varian. Kolom berat (g) opsional per varian.
                  </p>
                )}
                {variants.map((v, idx) => (
                  <div key={v.id ?? `new-${idx}`} className="grid grid-cols-12 items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="SKU"
                      value={v.sku}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, sku: e.target.value } : item
                          )
                        )
                      }
                      className="input input-bordered input-xs col-span-2"
                    />
                    <input
                      type="text"
                      placeholder="Nama (mis. Merah / 42)"
                      value={v.name}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      className="input input-bordered input-xs col-span-3"
                    />
                    <input
                      type="number"
                      placeholder="Harga"
                      value={v.price}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, price: e.target.value } : item
                          )
                        )
                      }
                      className="input input-bordered input-xs col-span-2"
                    />
                    <input
                      type="number"
                      placeholder="Stok"
                      value={v.stock}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, stock: e.target.value } : item
                          )
                        )
                      }
                      className="input input-bordered input-xs col-span-2"
                    />
                    <input
                      type="number"
                      placeholder="Berat (g)"
                      min={10}
                      value={v.weightGrams}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, weightGrams: e.target.value }
                              : item
                          )
                        )
                      }
                      className="input input-bordered input-xs col-span-2"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="btn btn-ghost btn-xs col-span-1 text-error"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-5">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="checkbox checkbox-success checkbox-sm"
                  />
                  <span className="text-sm font-medium">
                    Produk Aktif (Tampil di Etalase)
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="checkbox checkbox-primary checkbox-sm"
                  />
                  <span className="text-sm font-medium">
                    Tampilkan di Produk Pilihan (Featured)
                  </span>
                </label>
              </div>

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
                  {editing ? "Simpan Perubahan" : "Tambah Produk"}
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
        title={`Hapus "${pendingDelete?.name}"?`}
        description="Produk yang sudah pernah dipesan tidak dapat dihapus karena dilindungi oleh integritas riwayat pesanan."
        confirmLabel="Ya, Hapus"
        confirmTone="error"
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
