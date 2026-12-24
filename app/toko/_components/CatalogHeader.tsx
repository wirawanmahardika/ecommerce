"use client";

import Link from "next/link";
import {
  ChevronRight,
  LayoutGrid,
  Rows3,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type { FilterOption } from "./catalog.contract";

interface CatalogHeaderProps {
  query: string;
  productCount: number;
  sort: string;
  denseGrid: boolean;
  categories: FilterOption[];
  selectedCategories: number[];
  activeFilterCount: number;
  onQueryChange: (value: string) => void;
  onSortChange: (value: string) => void;
  onDenseGridChange: (dense: boolean) => void;
  onClearCategories: () => void;
  onToggleCategory: (id: number) => void;
  onOpenMobileFilter: () => void;
}

export default function CatalogHeader({
  query,
  productCount,
  sort,
  denseGrid,
  categories,
  selectedCategories,
  activeFilterCount,
  onQueryChange,
  onSortChange,
  onDenseGridChange,
  onClearCategories,
  onToggleCategory,
  onOpenMobileFilter,
}: CatalogHeaderProps) {
  return (
    <div className="border-b border-base-300/80 bg-base-100">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <nav className="mb-2 flex items-center gap-1.5 text-xs font-medium text-base-content/55">
          <Link href="/" className="hover:text-primary">
            Beranda
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-base-content">
            Katalog Koleksi
          </span>
        </nav>

        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Eksplorasi Produk</span>
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
              {query.trim()
                ? `Hasil Pencarian “${query.trim()}”`
                : "Katalog Koleksi Lengkap"}
            </h1>
            <p className="mt-1 text-sm text-base-content/60">
              Menampilkan{" "}
              <span className="font-bold text-base-content tabular-nums">
                {productCount}
              </span>{" "}
              produk siap kirim
            </p>
          </div>

          {/* Search + Sort + Grid Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex h-10.5 flex-1 items-center gap-2 rounded-full border border-base-300 bg-base-200/70 px-4 text-sm focus-within:border-primary focus-within:bg-base-100 sm:w-68 sm:flex-initial">
              <Search className="h-4 w-4 shrink-0 text-base-content/45" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Filter nama produk..."
                className="w-full min-w-0 grow bg-transparent focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => onQueryChange("")}
                  aria-label="Hapus pencarian"
                  className="text-base-content/45 hover:text-base-content"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>

            <select
              value={sort}
              onChange={(e) => onSortChange(e.target.value)}
              className="select select-bordered h-10.5 min-h-10.5 rounded-full bg-base-100 text-sm font-semibold"
            >
              <option value="newest">Terbaru</option>
              <option value="price_asc">Harga Terendah</option>
              <option value="price_desc">Harga Tertinggi</option>
            </select>

            <div className="hidden items-center rounded-full border border-base-300 bg-base-200/70 p-1 xl:flex">
              <button
                type="button"
                onClick={() => onDenseGridChange(false)}
                title="Tampilan 3 Kolom"
                className={`rounded-full p-1.5 transition ${
                  !denseGrid
                    ? "bg-base-100 text-primary shadow-2xs"
                    : "text-base-content/50 hover:text-base-content"
                }`}
              >
                <Rows3 className="h-4 w-4 rotate-90" />
              </button>
              <button
                type="button"
                onClick={() => onDenseGridChange(true)}
                title="Tampilan 4 Kolom"
                className={`rounded-full p-1.5 transition ${
                  denseGrid
                    ? "bg-base-100 text-primary shadow-2xs"
                    : "text-base-content/50 hover:text-base-content"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenMobileFilter}
              className="btn btn-outline h-10.5 min-h-10.5 gap-2 rounded-full border-base-300 bg-base-100 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filter
              {activeFilterCount > 0 && (
                <span className="badge badge-primary badge-xs font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Horizontal Quick Category Strip */}
        {categories.length > 0 && (
          <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={onClearCategories}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                selectedCategories.length === 0
                  ? "bg-neutral text-neutral-content"
                  : "border border-base-300 bg-base-200/60 text-base-content/70 hover:text-base-content"
              }`}
            >
              Semua Kategori
            </button>
            {categories.map((cat) => {
              const active = selectedCategories.includes(cat.id);
              return (
                <button
                  key={`pill-${cat.id}`}
                  type="button"
                  onClick={() => onToggleCategory(cat.id)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold capitalize transition ${
                    active
                      ? "bg-primary text-primary-content shadow-2xs"
                      : "border border-base-300 bg-base-100 text-base-content/75 hover:border-primary/40 hover:text-primary"
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
