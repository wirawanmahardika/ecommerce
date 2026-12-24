"use client";

import { FormEvent, useEffect, useState } from "react";
import { X } from "lucide-react";
import ImageUploadField from "@/src/shared/ui/ImageUploadField";
import { useToast } from "@/src/shared/ui/ToastProvider";
import type {
  Option,
  ProductImageForm,
  ProductRow,
  ProductVariantForm,
} from "./admin-products.contract";
import ProductMediaAndVariantsFields from "./ProductMediaAndVariantsFields";

interface ProductFormModalProps {
  editing: ProductRow | null;
  brands: Option[];
  categories: Option[];
  onClose: () => void;
  onSaved: () => void;
}

export default function ProductFormModal({
  editing,
  brands,
  categories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [brandName, setBrandName] = useState(
    editing
      ? (editing.brandName ??
          brands.find((b) => b.id === editing.brandId)?.name ??
          "")
      : ""
  );
  const [categoryName, setCategoryName] = useState(
    editing
      ? (editing.categoryName ??
          categories.find((c) => c.id === editing.categoryId)?.name ??
          "")
      : ""
  );
  const [price, setPrice] = useState(editing ? String(editing.price) : "");
  const [stock, setStock] = useState(editing ? String(editing.stock) : "");
  const [weightGrams, setWeightGrams] = useState(
    editing ? String(editing.weightGrams ?? 500) : "500"
  );
  const [imageUrl, setImageUrl] = useState(editing?.imageUrl ?? "");
  const [isFeatured, setIsFeatured] = useState(editing?.isFeatured ?? false);
  const [isActive, setIsActive] = useState(editing?.isActive ?? true);
  const [images, setImages] = useState<ProductImageForm[]>([]);
  const [variants, setVariants] = useState<ProductVariantForm[]>([]);

  useEffect(() => {
    if (!editing) return;
    let cancelled = false;

    fetch(`/api/products/${editing.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.data) return;
        const detail = json.data;
        if (Array.isArray(detail.images)) {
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
        if (Array.isArray(detail.variants)) {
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
      })
      .catch(() => {
        // Fallback to basic product fields already loaded
      });

    return () => {
      cancelled = true;
    };
  }, [editing]);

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
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-h-[90vh] max-w-2xl overflow-y-auto">
        <div className="flex items-center justify-between border-b border-base-200 pb-3">
          <h3 className="text-lg font-bold">
            {editing ? "Edit Produk" : "Tambah Produk Baru"}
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
              <label className="label text-xs font-semibold">Stok Utama</label>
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

          <ProductMediaAndVariantsFields
            defaultPrice={price}
            defaultStock={stock}
            images={images}
            setImages={setImages}
            variants={variants}
            setVariants={setVariants}
          />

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
              {saving && <span className="loading loading-spinner loading-xs" />}
              {editing ? "Simpan Perubahan" : "Tambah Produk"}
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop bg-black/40" onClick={onClose} />
    </div>
  );
}
