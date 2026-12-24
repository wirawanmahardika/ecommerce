"use client";

import Link from "next/link";
import { Minus, Package, Plus, Trash2 } from "lucide-react";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { CartItemRow } from "./cart.contract";

interface CartItemsSectionProps {
  items: CartItemRow[];
  selectedIds: number[];
  allSelected: boolean;
  selectedCount: number;
  cartCount: number;
  subtotal: number;
  onToggleSelectAll: () => void;
  onToggleSelectItem: (cartItemId: number) => void;
  onUpdateQty: (cartItemId: number, quantity: number) => void;
  onRemoveItem: (cartItemId: number) => void;
}

export default function CartItemsSection({
  items,
  selectedIds,
  allSelected,
  selectedCount,
  cartCount,
  subtotal,
  onToggleSelectAll,
  onToggleSelectItem,
  onUpdateQty,
  onRemoveItem,
}: CartItemsSectionProps) {
  return (
    <section className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral text-xs font-extrabold text-neutral-content">
            1
          </span>
          <div>
            <h2 className="text-base font-extrabold">
              Daftar Produk ({selectedCount}/{cartCount} item dipilih)
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={onToggleSelectAll}
              className="checkbox checkbox-primary checkbox-xs"
            />
            Pilih Semua
          </label>
          <span className="text-xs font-semibold text-base-content/55 tabular-nums">
            Subtotal: {formatCurrency(subtotal)}
          </span>
        </div>
      </div>

      <div className="divide-y divide-base-200 px-6">
        {items.map((item) => {
          const isChecked = selectedIds.includes(item.id);
          return (
            <div
              key={item.id}
              className={`flex flex-col gap-4 py-5 transition sm:flex-row sm:items-center ${
                isChecked ? "" : "opacity-55"
              }`}
            >
              <div className="flex flex-1 items-center gap-4">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleSelectItem(item.id)}
                  aria-label={`Pilih ${item.name}`}
                  className="checkbox checkbox-primary checkbox-sm shrink-0"
                />
                <Link
                  href={`/toko/${item.slug || item.productId}`}
                  className="flex h-22 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-base-200 bg-base-200/70 p-2.5"
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <Package className="h-8 w-8 text-base-content/25" />
                  )}
                </Link>

                <div className="min-w-0 flex-1 space-y-1">
                  <Link
                    href={`/toko/${item.slug || item.productId}`}
                    className="line-clamp-1 text-base font-bold text-base-content transition hover:text-primary"
                  >
                    {item.name}
                  </Link>

                  {item.variantName && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                        {item.variantName}
                      </span>
                      {item.variantSku && (
                        <span className="font-mono text-[11px] text-base-content/50">
                          {item.variantSku}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                    <span className="font-semibold text-base-content/70 tabular-nums">
                      {formatCurrency(item.price)} / item
                    </span>
                    <span className="text-base-content/30">&bull;</span>
                    <span
                      className={
                        item.stock <= 5
                          ? "font-bold text-warning"
                          : "text-base-content/55"
                      }
                    >
                      Stok: {item.stock}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-base-200 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                <span className="text-base font-extrabold text-base-content tabular-nums">
                  {formatCurrency(item.price * item.quantity)}
                </span>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-full border border-base-300 bg-base-200/60 p-0.5">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                      className="btn btn-ghost btn-circle btn-xs"
                      aria-label="Kurangi jumlah"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-8 text-center text-xs font-extrabold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.stock}
                      onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                      className="btn btn-ghost btn-circle btn-xs"
                      aria-label="Tambah jumlah"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label="Hapus produk"
                    title="Hapus dari keranjang"
                    className="btn btn-ghost btn-circle btn-sm text-base-content/45 hover:bg-error/10 hover:text-error"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
