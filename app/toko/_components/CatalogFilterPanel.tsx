"use client";

import { SlidersHorizontal } from "lucide-react";
import { PRICE_PRESETS, type FilterOption } from "./catalog.contract";

interface CatalogFilterPanelProps {
  categories: FilterOption[];
  brands: FilterOption[];
  selectedCategories: number[];
  selectedBrands: number[];
  minPrice: string;
  maxPrice: string;
  activeFilterCount: number;
  hasAnyFilter: boolean;
  onToggleCategory: (id: number) => void;
  onToggleBrand: (id: number) => void;
  onPriceChange: (min: string, max: string) => void;
  onReset: () => void;
}

export default function CatalogFilterPanel({
  categories,
  brands,
  selectedCategories,
  selectedBrands,
  minPrice,
  maxPrice,
  activeFilterCount,
  hasAnyFilter,
  onToggleCategory,
  onToggleBrand,
  onPriceChange,
  onReset,
}: CatalogFilterPanelProps) {
  return (
    <div className="rounded-2xl border border-base-300/85 bg-base-100 p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-base-200 pb-4">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </div>
          <h2 className="text-sm font-extrabold tracking-tight">
            Filter Katalog
          </h2>
          {activeFilterCount > 0 && (
            <span className="badge badge-primary badge-xs font-bold">
              {activeFilterCount}
            </span>
          )}
        </div>
        {hasAnyFilter && (
          <button
            type="button"
            onClick={onReset}
            className="btn btn-ghost btn-xs rounded-full text-primary hover:bg-primary/10"
          >
            Reset
          </button>
        )}
      </div>

      <div className="mt-5 space-y-6">
        {/* Categories */}
        <div className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-base-content/50">
            Kategori
          </h3>
          {categories.length === 0 ? (
            <p className="text-xs text-base-content/50">Memuat kategori...</p>
          ) : (
            <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
              {categories.map((cat) => {
                const checked = selectedCategories.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                      checked
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-base-content/80 hover:bg-base-200/70"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleCategory(cat.id)}
                      className="checkbox checkbox-primary checkbox-xs shrink-0 rounded-md"
                    />
                    <span className="capitalize">{cat.name}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-base-200" />

        {/* Brands */}
        <div className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-base-content/50">
            Brand
          </h3>
          {brands.length === 0 ? (
            <p className="text-xs text-base-content/50">Memuat brand...</p>
          ) : (
            <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
              {brands.map((brand) => {
                const checked = selectedBrands.includes(brand.id);
                return (
                  <label
                    key={brand.id}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                      checked
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-base-content/80 hover:bg-base-200/70"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleBrand(brand.id)}
                      className="checkbox checkbox-primary checkbox-xs shrink-0 rounded-md"
                    />
                    <span className="capitalize">{brand.name}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-base-200" />

        {/* Price Range + Quick Presets */}
        <div className="space-y-3">
          <h3 className="text-[11px] font-bold uppercase tracking-widest text-base-content/50">
            Rentang Harga
          </h3>

          <div className="flex flex-wrap gap-1.5">
            {PRICE_PRESETS.map((preset) => {
              const isPresetActive =
                minPrice === preset.min && maxPrice === preset.max;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    if (isPresetActive) {
                      onPriceChange("", "");
                    } else {
                      onPriceChange(preset.min, preset.max);
                    }
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    isPresetActive
                      ? "border-primary bg-primary text-primary-content"
                      : "border-base-300 bg-base-200/60 text-base-content/75 hover:border-primary/40"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-base-content/55">
                Minimum
              </span>
              <label className="input input-bordered input-sm flex w-full items-center gap-1.5 rounded-xl bg-base-100">
                <span className="text-xs font-semibold text-base-content/45">
                  Rp
                </span>
                <input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={minPrice}
                  onChange={(e) => onPriceChange(e.target.value, maxPrice)}
                  className="w-full min-w-0 grow tabular-nums"
                />
              </label>
            </div>
            <div className="space-y-1">
              <span className="block text-[11px] font-medium text-base-content/55">
                Maksimum
              </span>
              <label className="input input-bordered input-sm flex w-full items-center gap-1.5 rounded-xl bg-base-100">
                <span className="text-xs font-semibold text-base-content/45">
                  Rp
                </span>
                <input
                  type="number"
                  min={0}
                  placeholder="∞"
                  value={maxPrice}
                  onChange={(e) => onPriceChange(minPrice, e.target.value)}
                  className="w-full min-w-0 grow tabular-nums"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
