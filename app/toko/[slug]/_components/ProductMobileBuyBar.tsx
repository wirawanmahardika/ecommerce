"use client";

import { Check, ShoppingCart } from "lucide-react";
import { formatCurrency } from "@/src/shared/lib/utils";

interface ProductMobileBuyBarProps {
  label: string;
  totalPrice: number;
  disabled: boolean;
  addedFeedback: boolean;
  onAddToCart: (mode: "cart" | "buy") => void;
}

export default function ProductMobileBuyBar({
  label,
  totalPrice,
  disabled,
  addedFeedback,
  onAddToCart,
}: ProductMobileBuyBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-15.5 z-30 border-t border-base-300 bg-base-100/95 px-4 py-2.5 shadow-lg backdrop-blur-md sm:hidden">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="block truncate text-[11px] font-medium text-base-content/60">
            {label}
          </span>
          <span className="text-base font-extrabold text-primary tabular-nums">
            {formatCurrency(totalPrice)}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAddToCart("cart")}
            aria-label="Tambah ke Keranjang"
            className="btn btn-outline btn-sm h-10 rounded-xl border-base-300 px-3"
          >
            {addedFeedback ? (
              <Check className="h-4 w-4 text-success" />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onAddToCart("buy")}
            className="btn btn-primary btn-sm h-10 rounded-xl px-4 font-bold"
          >
            Beli Sekarang
          </button>
        </div>
      </div>
    </div>
  );
}
