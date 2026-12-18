"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  Flame,
  Heart,
  Layers,
  Package,
  ShoppingBag,
  Star,
} from "lucide-react";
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
  initialWishlisted = false,
  onWishlistChange,
}: {
  product: ProductItem;
  onAdded?: () => void;
  initialWishlisted?: boolean;
  onWishlistChange?: (productId: number, wishlisted: boolean) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [overrideWishlisted, setOverrideWishlisted] = useState<boolean | null>(
    null
  );
  const [togglingWishlist, setTogglingWishlist] = useState(false);
  const wishlisted = overrideWishlisted ?? initialWishlisted;
  const router = useRouter();
  const detailHref = `/toko/${product.slug || product.id}`;
  const hasVariants = (product.variantCount ?? 0) > 0;
  const isOutOfStock = product.stock <= 0;
  const isLowStock = !hasVariants && product.stock > 0 && product.stock <= 5;

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (togglingWishlist) return;
    setTogglingWishlist(true);
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        const json = await res.json();
        const next = Boolean(json.data?.wishlisted);
        setOverrideWishlisted(next);
        onWishlistChange?.(product.id, next);
      }
    } finally {
      setTogglingWishlist(false);
    }
  };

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
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("tokosedia:cart-updated"));
        }
        onAdded?.();
        setTimeout(() => setAdded(false), 1600);
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-base-300/85 bg-base-100 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl">
      {/* Portrait Visual Stage */}
      <Link
        href={detailHref}
        className="relative block aspect-4/5 w-full overflow-hidden bg-base-200/75 p-5"
      >
        <div className="flex h-full w-full items-center justify-center">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              className={`max-h-full max-w-full object-contain transition-transform duration-500 ease-out group-hover:scale-108 ${
                isOutOfStock ? "opacity-50 grayscale" : ""
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-base-content/20">
              <Package className="h-14 w-14" />
            </div>
          )}
        </div>

        {/* Top Badges */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5">
            {isOutOfStock && (
              <span className="badge badge-error badge-sm font-bold shadow-2xs">
                Stok Habis
              </span>
            )}
            {isLowStock && (
              <span className="badge badge-warning badge-sm gap-1 font-bold shadow-2xs">
                <Flame className="h-3 w-3" />
                Sisa {product.stock}
              </span>
            )}
            {hasVariants && (
              <span className="inline-flex items-center gap-1 rounded-full bg-neutral/85 px-2.5 py-1 text-[11px] font-semibold text-neutral-content backdrop-blur-xs">
                <Layers className="h-3 w-3 text-accent" />
                {product.variantCount} Varian
              </span>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {product.brandName && (
              <span className="rounded-full border border-base-300/80 bg-base-100/90 px-2.5 py-1 text-[11px] font-semibold text-base-content/80 shadow-2xs backdrop-blur-xs">
                {product.brandName}
              </span>
            )}
            <button
              type="button"
              disabled={togglingWishlist}
              onClick={handleToggleWishlist}
              aria-label={wishlisted ? "Hapus dari wishlist" : "Simpan ke wishlist"}
              title={wishlisted ? "Tersimpan di Wishlist" : "Simpan ke Wishlist"}
              className={`flex h-8 w-8 items-center justify-center rounded-full border shadow-2xs backdrop-blur-xs transition ${
                wishlisted
                  ? "border-error/40 bg-error/15 text-error"
                  : "border-base-300/80 bg-base-100/90 text-base-content/60 hover:border-error/40 hover:text-error"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${wishlisted ? "fill-current" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Subtle Quick-View Corner Indicator */}
        <span className="pointer-events-none absolute right-3 bottom-3 flex h-8 w-8 translate-y-2 items-center justify-center rounded-full bg-base-100/95 text-base-content opacity-0 shadow-md transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </Link>

      {/* Editorial Product Info */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-bold uppercase tracking-wider text-primary">
              {product.categoryName || "Koleksi"}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning/12 px-2 py-0.5 text-xs font-bold text-warning">
              <Star className="h-3 w-3 fill-current" />
              <span className="tabular-nums">{product.rating ?? "5.0"}</span>
            </span>
          </div>

          <Link
            href={detailHref}
            className="block transition-colors group-hover:text-primary"
          >
            <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-snug text-base-content sm:text-base">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="space-y-3 border-t border-base-200 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-base font-extrabold tracking-tight text-base-content tabular-nums sm:text-lg">
              {formatCurrency(product.price)}
            </span>
            <span className="shrink-0 text-[11px] font-medium text-base-content/55">
              {hasVariants
                ? `${product.variantCount} opsi`
                : product.stock > 0
                  ? `Stok ${product.stock}`
                  : "Habis"}
            </span>
          </div>

          {hasVariants ? (
            <Link
              href={detailHref}
              className="btn btn-sm h-10 w-full rounded-xl border-base-300 bg-base-200/80 font-semibold text-base-content transition-colors hover:border-neutral hover:bg-neutral hover:text-neutral-content"
            >
              <Layers className="h-4 w-4" />
              Pilih Varian
            </Link>
          ) : (
            <button
              type="button"
              disabled={adding || isOutOfStock}
              onClick={handleAddToCart}
              className={`btn btn-sm h-10 w-full rounded-xl font-semibold transition-all ${
                added
                  ? "btn-success text-success-content"
                  : isOutOfStock
                    ? "btn-disabled"
                    : "border-base-300 bg-base-200/80 text-base-content hover:border-primary hover:bg-primary hover:text-primary-content"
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
                  Masuk Keranjang
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  Tambah Keranjang
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
