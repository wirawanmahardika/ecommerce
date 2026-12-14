"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Layers, Package, ShoppingCart, Star } from "lucide-react";
import { formatCurrency } from "@/src/shared/lib/utils";

export interface ProductItem {
  id: number;
  slug?: string;
  name: string;
  description?: string | null;
  price: number;
  stock: number;
  rating: string | null;
  imageUrl: string | null;
  brandName?: string | null;
  categoryName?: string | null;
  variantCount?: number;
}

export default function ProductCard({
  product,
  onAdded,
}: {
  product: ProductItem;
  onAdded?: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const router = useRouter();
  const detailHref = `/toko/${product.slug || product.id}`;
  const hasVariants = (product.variantCount ?? 0) > 0;

  const handleAddToCart = async () => {
    setAdding(true);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity: 1 }),
      });

      if (res.status === 401) {
        router.push("/login");
        return;
      }

      if (res.ok) {
        setAdded(true);
        onAdded?.();
        setTimeout(() => setAdded(false), 1500);
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="card card-border group bg-base-100 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <Link href={detailHref} className="block">
        <figure className="relative h-52 bg-base-200 p-6">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="max-h-40 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-40 w-full items-center justify-center text-base-content/25">
              <Package className="h-14 w-14" />
            </div>
          )}
          {!hasVariants && product.stock <= 0 && (
            <span className="badge badge-error badge-sm absolute left-3 top-3 font-semibold">
              Habis
            </span>
          )}
          {hasVariants && (
            <span className="badge badge-primary badge-sm absolute left-3 top-3 gap-1 font-semibold">
              <Layers className="h-3 w-3" />
              {product.variantCount} Varian
            </span>
          )}
          {product.brandName && (
            <span className="badge badge-ghost badge-sm absolute right-3 top-3 bg-base-100/90 font-medium shadow-xs backdrop-blur-xs">
              {product.brandName}
            </span>
          )}
        </figure>
      </Link>

      <div className="card-body gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            {product.categoryName || "Fashion"}
          </span>
          <span className="badge badge-soft badge-warning badge-xs gap-1 font-semibold">
            <Star className="h-3 w-3 fill-current" />
            {product.rating ?? "5.0"}
          </span>
        </div>

        <Link href={detailHref} className="hover:text-primary transition-colors">
          <h3 className="card-title line-clamp-1 text-base font-semibold">
            {product.name}
          </h3>
        </Link>

        {product.description && (
          <p className="line-clamp-2 text-xs text-base-content/60">
            {product.description}
          </p>
        )}

        <div className="mt-auto pt-3">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="text-lg font-bold text-base-content">
              {formatCurrency(product.price)}
            </span>
            <span className="text-xs text-base-content/60">
              {hasVariants
                ? `${product.variantCount} pilihan`
                : `Stok: ${product.stock}`}
            </span>
          </div>

          <div className="card-actions">
            {hasVariants ? (
              <Link
                href={detailHref}
                className="btn btn-block btn-neutral hover:btn-primary"
              >
                <Layers className="h-4 w-4" />
                Pilih Varian
              </Link>
            ) : (
              <button
                type="button"
                disabled={adding || product.stock <= 0}
                onClick={handleAddToCart}
                className={`btn btn-block ${
                  added ? "btn-success" : "btn-neutral hover:btn-primary"
                }`}
              >
                {adding ? (
                  <>
                    <span className="loading loading-spinner loading-xs" />
                    Menambahkan...
                  </>
                ) : added ? (
                  <>
                    <Check className="h-4 w-4" />
                    Ditambahkan
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4" />
                    Tambah ke Keranjang
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
