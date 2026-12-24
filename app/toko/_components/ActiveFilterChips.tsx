"use client";

import { X } from "lucide-react";
import type { FilterOption } from "./catalog.contract";

interface ActiveFilterChipsProps {
  query: string;
  categories: FilterOption[];
  brands: FilterOption[];
  selectedCategories: number[];
  selectedBrands: number[];
  minPrice: string;
  maxPrice: string;
  onClearQuery: () => void;
  onToggleCategory: (id: number) => void;
  onToggleBrand: (id: number) => void;
  onClearPrice: () => void;
  onResetAll: () => void;
}

export default function ActiveFilterChips({
  query,
  categories,
  brands,
  selectedCategories,
  selectedBrands,
  minPrice,
  maxPrice,
  onClearQuery,
  onToggleCategory,
  onToggleBrand,
  onClearPrice,
  onResetAll,
}: ActiveFilterChipsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-base-300/85 bg-base-100 px-4 py-3 shadow-2xs">
      <span className="mr-1 text-xs font-semibold text-base-content/55">
        Filter aktif:
      </span>
      {query.trim() && (
        <button
          type="button"
          onClick={onClearQuery}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary transition hover:bg-primary/20"
        >
          &ldquo;{query.trim()}&rdquo;
          <X className="h-3 w-3" />
        </button>
      )}
      {selectedCategories.map((id) => {
        const cat = categories.find((c) => c.id === id);
        if (!cat) return null;
        return (
          <button
            key={`cat-${id}`}
            type="button"
            onClick={() => onToggleCategory(id)}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold capitalize text-primary transition hover:bg-primary/20"
          >
            {cat.name}
            <X className="h-3 w-3" />
          </button>
        );
      })}
      {selectedBrands.map((id) => {
        const brand = brands.find((b) => b.id === id);
        if (!brand) return null;
        return (
          <button
            key={`brand-${id}`}
            type="button"
            onClick={() => onToggleBrand(id)}
            className="inline-flex items-center gap-1.5 rounded-full bg-neutral/10 px-3 py-1 text-xs font-semibold capitalize text-base-content transition hover:bg-neutral/20"
          >
            {brand.name}
            <X className="h-3 w-3" />
          </button>
        );
      })}
      {(minPrice || maxPrice) && (
        <button
          type="button"
          onClick={onClearPrice}
          className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent tabular-nums"
        >
          Rp {minPrice || "0"} &ndash; {maxPrice ? `Rp ${maxPrice}` : "∞"}
          <X className="h-3 w-3" />
        </button>
      )}
      <button
        type="button"
        onClick={onResetAll}
        className="ml-auto text-xs font-bold text-primary hover:underline"
      >
        Bersihkan semua
      </button>
    </div>
  );
}
