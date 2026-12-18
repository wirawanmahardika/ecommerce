"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronRight,
  LayoutGrid,
  PackageSearch,
  Rows3,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { ProductCard, type ProductItem } from "@/src/modules/catalog/client";

interface FilterOption {
  id: number;
  name: string;
}

const PRICE_PRESETS = [
  { label: "< Rp 150rb", min: "", max: "150000" },
  { label: "Rp 150rb – 350rb", min: "150000", max: "350000" },
  { label: "Rp 350rb – 750rb", min: "350000", max: "750000" },
  { label: "> Rp 750rb", min: "750000", max: "" },
];

function TokoCatalogContent({
  initialQuery,
  initialCategories,
  initialSort,
}: {
  initialQuery: string;
  initialCategories: number[];
  initialSort: string;
}) {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<FilterOption[]>([]);
  const [brands, setBrands] = useState<FilterOption[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState(initialQuery);
  const [selectedCategories, setSelectedCategories] =
    useState<number[]>(initialCategories);
  const [selectedBrands, setSelectedBrands] = useState<number[]>([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [denseGrid, setDenseGrid] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((j) => setCategories(j.data ?? []))
      .catch(() => {});

    fetch("/api/brands")
      .then((r) => r.json())
      .then((j) => setBrands(j.data ?? []))
      .catch(() => {});

    fetch("/api/wishlist?idsOnly=true")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (Array.isArray(j?.data)) setWishlistIds(j.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (selectedCategories.length > 0)
      params.set("categoryIds", selectedCategories.join(","));
    if (selectedBrands.length > 0)
      params.set("brandIds", selectedBrands.join(","));
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (sort) params.set("sort", sort);

    fetch(`/api/products?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (active) setProducts(json.data ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, selectedCategories, selectedBrands, minPrice, maxPrice, sort]);

  const toggleId = (
    list: number[],
    id: number,
    setter: (v: number[]) => void
  ) => {
    setLoading(true);
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const resetFilters = () => {
    setLoading(true);
    setQuery("");
    setSelectedCategories([]);
    setSelectedBrands([]);
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
  };

  const activeFilterCount =
    selectedCategories.length +
    selectedBrands.length +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0);

  const hasAnyFilter = activeFilterCount > 0 || query.trim().length > 0;

  const FilterPanel = (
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
            onClick={resetFilters}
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
                      onChange={() =>
                        toggleId(
                          selectedCategories,
                          cat.id,
                          setSelectedCategories
                        )
                      }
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
                      onChange={() =>
                        toggleId(selectedBrands, brand.id, setSelectedBrands)
                      }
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
                    setLoading(true);
                    if (isPresetActive) {
                      setMinPrice("");
                      setMaxPrice("");
                    } else {
                      setMinPrice(preset.min);
                      setMaxPrice(preset.max);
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
                  onChange={(e) => {
                    setLoading(true);
                    setMinPrice(e.target.value);
                  }}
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
                  onChange={(e) => {
                    setLoading(true);
                    setMaxPrice(e.target.value);
                  }}
                  className="w-full min-w-0 grow tabular-nums"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar />

      {/* Editorial Catalog Header */}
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
                  {products.length}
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
                  onChange={(e) => {
                    setLoading(true);
                    setQuery(e.target.value);
                  }}
                  placeholder="Filter nama produk..."
                  className="w-full min-w-0 grow bg-transparent focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setLoading(true);
                      setQuery("");
                    }}
                    aria-label="Hapus pencarian"
                    className="text-base-content/45 hover:text-base-content"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>

              <select
                value={sort}
                onChange={(e) => {
                  setLoading(true);
                  setSort(e.target.value);
                }}
                className="select select-bordered h-10.5 min-h-10.5 rounded-full bg-base-100 text-sm font-semibold"
              >
                <option value="newest">Terbaru</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
              </select>

              <div className="hidden items-center rounded-full border border-base-300 bg-base-200/70 p-1 xl:flex">
                <button
                  type="button"
                  onClick={() => setDenseGrid(false)}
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
                  onClick={() => setDenseGrid(true)}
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
                onClick={() => setMobileFilterOpen(true)}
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
                onClick={() => {
                  setLoading(true);
                  setSelectedCategories([]);
                }}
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
                    onClick={() =>
                      toggleId(
                        selectedCategories,
                        cat.id,
                        setSelectedCategories
                      )
                    }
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="hidden lg:sticky lg:top-24 lg:col-span-3 lg:block lg:self-start">
            {FilterPanel}
          </aside>

          <div className="space-y-5 lg:col-span-9">
            {/* Active Filter Chips */}
            {hasAnyFilter && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-base-300/85 bg-base-100 px-4 py-3 shadow-2xs">
                <span className="mr-1 text-xs font-semibold text-base-content/55">
                  Filter aktif:
                </span>
                {query.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setLoading(true);
                      setQuery("");
                    }}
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
                      onClick={() =>
                        toggleId(
                          selectedCategories,
                          id,
                          setSelectedCategories
                        )
                      }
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
                      onClick={() =>
                        toggleId(selectedBrands, id, setSelectedBrands)
                      }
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
                    onClick={() => {
                      setLoading(true);
                      setMinPrice("");
                      setMaxPrice("");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent tabular-nums"
                  >
                    Rp {minPrice || "0"} &ndash;{" "}
                    {maxPrice ? `Rp ${maxPrice}` : "∞"}
                    <X className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ml-auto text-xs font-bold text-primary hover:underline"
                >
                  Bersihkan semua
                </button>
              </div>
            )}

            {loading ? (
              <div
                className={`grid grid-cols-2 gap-4 sm:gap-6 ${
                  denseGrid ? "xl:grid-cols-4" : "xl:grid-cols-3"
                }`}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="skeleton aspect-3/4 w-full rounded-2xl"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 bg-base-100 px-6 py-20 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-base-200 text-base-content/35">
                  <PackageSearch className="h-8 w-8" />
                </div>
                <h3 className="text-lg font-extrabold">
                  Tidak ada produk yang cocok
                </h3>
                <p className="mt-1 max-w-md text-sm text-base-content/60">
                  Coba gunakan kata kunci yang lebih umum atau hapus beberapa
                  filter kategori, brand, dan harga.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn btn-primary btn-sm mt-5 rounded-full px-6 font-semibold"
                >
                  Reset Semua Filter
                </button>
              </div>
            ) : (
              <div
                className={`grid grid-cols-2 gap-4 sm:gap-6 ${
                  denseGrid ? "xl:grid-cols-4" : "xl:grid-cols-3"
                }`}
              >
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    initialWishlisted={wishlistIds.includes(product.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div
          onClick={() => setMobileFilterOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-neutral/50 backdrop-blur-xs lg:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-sm flex-col bg-base-200 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-base-300 bg-base-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                <span className="font-extrabold">Filter Katalog</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Tutup filter"
                className="btn btn-ghost btn-circle btn-sm"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{FilterPanel}</div>
            <div className="border-t border-base-300 bg-base-100 p-4">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="btn btn-primary w-full rounded-xl font-bold"
              >
                Tampilkan {products.length} Produk
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

function TokoSearchBridge() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const singleCat = searchParams.get("categoryId");
  const multiCats = searchParams.get("categoryIds");
  const initialSort = searchParams.get("sort") || "newest";

  const parsedCats: number[] = [];
  if (singleCat && !Number.isNaN(Number(singleCat))) {
    parsedCats.push(Number(singleCat));
  }
  if (multiCats) {
    for (const raw of multiCats.split(",")) {
      const num = Number(raw);
      if (!Number.isNaN(num) && !parsedCats.includes(num)) {
        parsedCats.push(num);
      }
    }
  }

  const bridgeKey = `${initialQuery}|${parsedCats.join(",")}|${initialSort}`;

  return (
    <TokoCatalogContent
      key={bridgeKey}
      initialQuery={initialQuery}
      initialCategories={parsedCats}
      initialSort={initialSort}
    />
  );
}

export default function TokoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-base-200">
          <Navbar />
          <div className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-10 sm:px-6 lg:px-8">
            <div className="skeleton h-28 w-full rounded-2xl" />
            <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="skeleton aspect-3/4 w-full rounded-2xl" />
              ))}
            </div>
          </div>
          <Footer />
        </div>
      }
    >
      <TokoSearchBridge />
    </Suspense>
  );
}
