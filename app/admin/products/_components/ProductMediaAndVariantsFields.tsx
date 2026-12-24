"use client";

import type { Dispatch, SetStateAction } from "react";
import { X } from "lucide-react";
import ImageUploadField from "@/src/shared/ui/ImageUploadField";
import type {
  ProductImageForm,
  ProductVariantForm,
} from "./admin-products.contract";

interface ProductMediaAndVariantsFieldsProps {
  defaultPrice: string;
  defaultStock: string;
  images: ProductImageForm[];
  setImages: Dispatch<SetStateAction<ProductImageForm[]>>;
  variants: ProductVariantForm[];
  setVariants: Dispatch<SetStateAction<ProductVariantForm[]>>;
}

export default function ProductMediaAndVariantsFields({
  defaultPrice,
  defaultStock,
  images,
  setImages,
  variants,
  setVariants,
}: ProductMediaAndVariantsFieldsProps) {
  return (
    <>
      <div className="space-y-2 rounded-box border border-base-300 p-3">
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
                  prev.map((item, i) => (i === idx ? { ...item, url } : item))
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

      <div className="space-y-2 rounded-box border border-base-300 p-3">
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
                  price: defaultPrice || "0",
                  stock: defaultStock || "0",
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
            Total stok produk otomatis disinkronkan dari jumlah stok varian.
            Kolom berat (g) opsional per varian.
          </p>
        )}
        {variants.map((v, idx) => (
          <div
            key={v.id ?? `new-${idx}`}
            className="grid grid-cols-12 items-center gap-1.5"
          >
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
                    i === idx ? { ...item, weightGrams: e.target.value } : item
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
    </>
  );
}
