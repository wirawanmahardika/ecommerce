"use client";

import { useEffect, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { ProductCard, type ProductItem } from "@/src/modules/catalog/client";

interface FilterOption {
  id: number;
  name: string;
}

export default function TokoPage() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<FilterOption[]>([]);
  const [brands, setBrands] = useState<FilterOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<number[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<number[]>([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");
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

  const toggleId = (list: number[], id: number, setter: (v: number[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const resetFilters = () => {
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
    <div className="rounded-box border border-base-300 bg-base-100 p-6 shadow-sm">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-base-200">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-primary" />
          <h2 className="text-base font-bold tracking-tight">Filter</h2>
          {activeFilterCount > 0 && (
            <span className="badge badge-primary badge-sm font-semibold">
              {activeFilterCount}
            </span>
          )}
        </div>
        {hasAnyFilter && (
          <button
            type="button"
            onClick={resetFilters}
            className="btn btn-ghost btn-xs text-primary hover:bg-primary/10"
          >
            Reset
          </button>
        )}
      </div>

      <div className="mt-5 space-y-6">
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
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
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      checked
                        ? "bg-primary/10 font-medium text-primary"
                        : "text-base-content/85 hover:bg-base-200/70"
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
                      className="checkbox checkbox-primary checkbox-sm shrink-0"
                    />
                    <span className="capitalize">{cat.name}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-base-200" />

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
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
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      checked
                        ? "bg-primary/10 font-medium text-primary"
                        : "text-base-content/85 hover:bg-base-200/70"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleId(selectedBrands, brand.id, setSelectedBrands)
                      }
                      className="checkbox checkbox-primary checkbox-sm shrink-0"
                    />
                    <span className="capitalize">{brand.name}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-base-200" />

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
            Rentang Harga
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="block text-xs text-base-content/60">
                Minimum
              </span>
              <label className="input input-bordered input-sm flex w-full items-center gap-1.5 bg-base-100">
                <span className="text-xs font-medium text-base-content/50">
                  Rp
                </span>
                <input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-full min-w-0 grow"
                />
              </label>
            </div>
            <div className="space-y-1">
              <span className="block text-xs text-base-content/60">
                Maksimum
              </span>
              <label className="input input-bordered input-sm flex w-full items-center gap-1.5 bg-base-100">
                <span className="text-xs font-medium text-base-content/50">
                  Rp
                </span>
                <input
                  type="number"
                  min={0}
                  placeholder="∞"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full min-w-0 grow"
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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Katalog Produk</h1>
            <p className="mt-1 text-sm text-base-content/60">
              Menampilkan {products.length} produk tersedia
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="input input-bordered flex flex-1 items-center gap-2 bg-base-100 sm:w-72">
              <Search className="h-4 w-4 shrink-0 text-base-content/50" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari produk..."
                className="grow"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Hapus pencarian"
                  className="btn btn-ghost btn-circle btn-xs text-base-content/50"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="select select-bordered bg-base-100 font-medium"
            >
              <option value="newest">Terbaru</option>
              <option value="price_asc">Harga Terendah</option>
              <option value="price_desc">Harga Tertinggi</option>
            </select>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="btn btn-outline gap-2 bg-base-100 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filter
              {activeFilterCount > 0 && (
                <span className="badge badge-primary badge-xs font-semibold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
          <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
            {FilterPanel}
          </aside>

          <div className="space-y-5 lg:col-span-3">
            {hasAnyFilter && (
              <div className="flex flex-wrap items-center gap-2 rounded-box border border-base-300 bg-base-100 px-4 py-3 shadow-2xs">
                <span className="mr-1 text-xs font-medium text-base-content/60">
                  Filter aktif:
                </span>
                {query.trim() && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="badge badge-soft badge-primary gap-1.5 py-2.5 text-xs font-medium"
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
                        toggleId(selectedCategories, id, setSelectedCategories)
                      }
                      className="badge badge-soft badge-primary gap-1.5 py-2.5 text-xs font-medium capitalize"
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
                      className="badge badge-soft badge-secondary gap-1.5 py-2.5 text-xs font-medium capitalize"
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
                      setMinPrice("");
                      setMaxPrice("");
                    }}
                    className="badge badge-soft badge-neutral gap-1.5 py-2.5 text-xs font-medium"
                  >
                    Rp {minPrice || "0"} – {maxPrice ? `Rp ${maxPrice}` : "∞"}
                    <X className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn btn-ghost btn-xs ml-auto text-primary"
                >
                  Hapus semua
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="skeleton h-80 w-full rounded-box" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="card card-border border-dashed bg-base-100 py-16 text-center">
                <div className="card-body items-center">
                  <p className="text-base font-semibold">
                    Produk tidak ditemukan
                  </p>
                  <p className="text-sm text-base-content/60">
                    Coba ubah kata kunci atau reset filter pencarian Anda.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="btn btn-primary btn-sm mt-2"
                  >
                    Reset Filter
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {mobileFilterOpen && (
        <div
          onClick={() => setMobileFilterOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs lg:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-sm flex-col bg-base-200 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-base-300 bg-base-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                <span className="font-bold">Filter Produk</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Tutup filter"
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{FilterPanel}</div>
            <div className="border-t border-base-300 bg-base-100 p-4">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="btn btn-primary w-full"
              >
                Lihat {products.length} Produk
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
