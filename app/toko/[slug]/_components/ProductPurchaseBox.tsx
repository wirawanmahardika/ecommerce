"use client";

import Link from "next/link";
import {
  Check,
  CreditCard,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Tag,
  Truck,
} from "lucide-react";
import { formatWeight } from "@/src/shared/lib/shipping";
import { formatCurrency } from "@/src/shared/lib/utils";
import type {
  ProductDetail,
  ProductVariant,
} from "./product-detail.contract";

interface ProductPurchaseBoxProps {
  product: ProductDetail;
  hasVariants: boolean;
  selectedVariantId: number | null;
  selectedVariant: ProductVariant | null;
  displayPrice: number;
  displayStock: number;
  displayWeightGrams: number;
  quantity: number;
  reviewTotal: number;
  shippingFee: number;
  submitting: "cart" | "buy" | null;
  addedFeedback: boolean;
  actionError: string | null;
  wishlisted: boolean;
  togglingWishlist: boolean;
  onSelectVariant: (variant: ProductVariant) => void;
  onDecrementQty: () => void;
  onIncrementQty: () => void;
  onAddToCart: (mode: "cart" | "buy") => void;
  onToggleWishlist: () => void;
}

export default function ProductPurchaseBox({
  product,
  hasVariants,
  selectedVariantId,
  selectedVariant,
  displayPrice,
  displayStock,
  displayWeightGrams,
  quantity,
  reviewTotal,
  shippingFee,
  submitting,
  addedFeedback,
  actionError,
  wishlisted,
  togglingWishlist,
  onSelectVariant,
  onDecrementQty,
  onIncrementQty,
  onAddToCart,
  onToggleWishlist,
}: ProductPurchaseBoxProps) {
  return (
    <div className="space-y-5 lg:col-span-5">
      <div className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-7">
        {/* Category + Brand + Rating Link */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {product.category && (
              <Link
                href={`/toko?categoryId=${product.category.id}`}
                className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary transition hover:bg-primary/20"
              >
                {product.category.name}
              </Link>
            )}
            {product.brand?.name && (
              <span className="rounded-full border border-base-300 px-3 py-1 text-xs font-semibold text-base-content/75">
                {product.brand.name}
              </span>
            )}
          </div>

          <a
            href="#ulasan"
            className="inline-flex items-center gap-1.5 rounded-full bg-warning/12 px-3 py-1 text-xs font-bold text-warning transition hover:bg-warning/20"
          >
            <Star className="h-3.5 w-3.5 fill-current" />
            <span className="tabular-nums">{product.rating ?? "5.0"}</span>
            <span className="text-base-content/55">({reviewTotal})</span>
          </a>
        </div>

        {/* Title & SKU */}
        <div className="mt-4">
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-base-content sm:text-3xl">
            {product.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            {selectedVariant && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-base-200 px-2.5 py-1 text-xs text-base-content/65">
                <Tag className="h-3 w-3 text-primary" />
                <span>SKU:</span>
                <span className="font-mono font-bold text-base-content">
                  {selectedVariant.sku}
                </span>
              </p>
            )}
            <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-base-200 px-2.5 py-1 text-xs font-medium text-base-content/65">
              Berat: {formatWeight(displayWeightGrams)}
            </p>
          </div>
        </div>

        {/* Price Showcase */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-base-200 bg-base-200/65 px-4 py-4">
          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-base-content/50">
              Harga Satuan
            </span>
            <span className="text-3xl font-extrabold tracking-tight text-primary tabular-nums">
              {formatCurrency(displayPrice)}
            </span>
          </div>
          <div className="text-right">
            <span
              className={`badge badge-sm font-bold ${
                displayStock > 0
                  ? "badge-soft badge-success"
                  : "badge-soft badge-error"
              }`}
            >
              {displayStock > 0 ? `Tersedia ${displayStock} unit` : "Stok Habis"}
            </span>
            {quantity > 1 && displayStock > 0 && (
              <p className="mt-1 text-xs font-semibold text-base-content/65 tabular-nums">
                Total: {formatCurrency(displayPrice * quantity)}
              </p>
            )}
          </div>
        </div>

        {/* Variant Selector */}
        {hasVariants && (
          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-base-content/60">
                Pilih Varian ({product.variants.length})
              </span>
              {selectedVariant && (
                <span className="text-xs font-bold text-primary">
                  {selectedVariant.name}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {product.variants.map((variant) => {
                const isSelected = variant.id === selectedVariantId;
                const isOutOfStock = variant.stock <= 0;
                const attrEntries = Object.entries(variant.attributes ?? {});

                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => onSelectVariant(variant)}
                    className={`relative flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                        : isOutOfStock
                          ? "border-base-300/70 bg-base-200/50 opacity-60 hover:opacity-85"
                          : "border-base-300 bg-base-100 hover:border-primary/50"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-bold text-base-content">
                        {variant.name}
                      </span>
                      {isSelected && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>

                    {attrEntries.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {attrEntries.map(([k, v]) => (
                          <span
                            key={k}
                            className="rounded-md bg-base-200 px-2 py-0.5 text-[11px] font-medium text-base-content/70"
                          >
                            {k}: {v}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-0.5 flex w-full items-center justify-between text-xs">
                      <span className="font-bold text-primary tabular-nums">
                        {formatCurrency(variant.price)}
                      </span>
                      <span
                        className={
                          isOutOfStock
                            ? "font-bold text-error"
                            : "text-base-content/55 tabular-nums"
                        }
                      >
                        {isOutOfStock ? "Habis" : `Stok ${variant.stock}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quantity Stepper */}
        <div className="mt-6 flex items-center justify-between rounded-2xl border border-base-200 px-4 py-3">
          <div>
            <span className="block text-sm font-bold">Kuantitas Beli</span>
            <span className="text-xs text-base-content/55">
              Maks. {Math.max(0, displayStock)} unit
            </span>
          </div>

          <div className="inline-flex items-center rounded-full border border-base-300 bg-base-200/60 p-1">
            <button
              type="button"
              disabled={quantity <= 1 || displayStock <= 0}
              onClick={onDecrementQty}
              className="btn btn-ghost btn-circle btn-xs"
              aria-label="Kurangi jumlah"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center text-sm font-extrabold tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              disabled={displayStock <= 0 || quantity >= displayStock}
              onClick={onIncrementQty}
              className="btn btn-ghost btn-circle btn-xs"
              aria-label="Tambah jumlah"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {actionError && (
          <div className="alert alert-error alert-soft mt-4 rounded-2xl text-xs font-semibold">
            <span>{actionError}</span>
          </div>
        )}

        {/* Desktop & Tablet Primary CTA Buttons */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={submitting !== null || displayStock <= 0}
            onClick={() => onAddToCart("cart")}
            className={`btn h-12 rounded-2xl font-bold ${
              addedFeedback
                ? "btn-success text-success-content"
                : "btn-outline border-base-300 hover:border-primary hover:bg-primary/10 hover:text-primary"
            }`}
          >
            {submitting === "cart" ? (
              <>
                <span className="loading loading-spinner loading-xs" />
                Menambahkan...
              </>
            ) : addedFeedback ? (
              <>
                <Check className="h-4.5 w-4.5" />
                Masuk Keranjang
              </>
            ) : (
              <>
                <ShoppingCart className="h-4.5 w-4.5" />
                + Keranjang
              </>
            )}
          </button>

          <button
            type="button"
            disabled={submitting !== null || displayStock <= 0}
            onClick={() => onAddToCart("buy")}
            className="btn btn-primary h-12 rounded-2xl font-bold shadow-md shadow-primary/20"
          >
            {submitting === "buy" ? (
              <>
                <span className="loading loading-spinner loading-xs" />
                Memproses...
              </>
            ) : (
              <>
                <ShoppingBag className="h-4.5 w-4.5" />
                Beli Sekarang
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          disabled={togglingWishlist}
          onClick={onToggleWishlist}
          className={`btn btn-sm mt-3 h-10 w-full gap-2 rounded-2xl font-bold ${
            wishlisted
              ? "btn-soft btn-error"
              : "btn-ghost border border-base-300"
          }`}
        >
          <Heart className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`} />
          {wishlisted ? "Tersimpan di Wishlist" : "Simpan ke Wishlist"}
        </button>

        {/* Guarantees Grid */}
        <div className="mt-6 grid grid-cols-1 gap-2.5 border-t border-base-200 pt-5 text-xs sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-xl bg-base-200/60 p-2.5 text-base-content/75">
            <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
            <span className="font-semibold">100% Original</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-base-200/60 p-2.5 text-base-content/75">
            <Truck className="h-4 w-4 shrink-0 text-primary" />
            <span className="font-semibold tabular-nums">
              {shippingFee === 0
                ? "Gratis Ongkir"
                : `Ongkir ${formatCurrency(shippingFee)}`}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-base-200/60 p-2.5 text-base-content/75">
            <CreditCard className="h-4 w-4 shrink-0 text-accent" />
            <span className="font-semibold">COD / TF / QRIS</span>
          </div>
        </div>
      </div>

      {/* Product Story / Description Card */}
      <div className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs">
        <h2 className="text-xs font-bold uppercase tracking-widest text-base-content/50">
          Detail &amp; Deskripsi Produk
        </h2>
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-base-content/80">
          {product.description ||
            "Produk koleksi resmi berkualitas tinggi, nyaman digunakan untuk aktivitas harian maupun gaya kasual."}
        </p>
      </div>
    </div>
  );
}
