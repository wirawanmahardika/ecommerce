"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PackageSearch, SlidersHorizontal, X } from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { ProductCard, type ProductItem } from "@/src/modules/catalog/client";
import type { FilterOption } from "./_components/catalog.contract";
import CatalogFilterPanel from "./_components/CatalogFilterPanel";
import CatalogHeader from "./_components/CatalogHeader";
import ActiveFilterChips from "./_components/ActiveFilterChips";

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

  const handlePriceChange = (min: string, max: string) => {
    setLoading(true);
    setMinPrice(min);
    setMaxPrice(max);
  };

  const activeFilterCount =
    selectedCategories.length +
    selectedBrands.length +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0);

  const hasAnyFilter = activeFilterCount > 0 || query.trim().length > 0;

  const filterPanelNode = (
    <CatalogFilterPanel
      categories={categories}
      brands={brands}
      selectedCategories={selectedCategories}
      selectedBrands={selectedBrands}
      minPrice={minPrice}
      maxPrice={maxPrice}
      activeFilterCount={activeFilterCount}
      hasAnyFilter={hasAnyFilter}
      onToggleCategory={(id) =>
        toggleId(selectedCategories, id, setSelectedCategories)
      }
      onToggleBrand={(id) => toggleId(selectedBrands, id, setSelectedBrands)}
      onPriceChange={handlePriceChange}
      onReset={resetFilters}
    />
  );

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar />

      <CatalogHeader
        query={query}
        productCount={products.length}
        sort={sort}
        denseGrid={denseGrid}
        categories={categories}
        selectedCategories={selectedCategories}
        activeFilterCount={activeFilterCount}
        onQueryChange={(val) => {
          setLoading(true);
          setQuery(val);
        }}
        onSortChange={(val) => {
          setLoading(true);
          setSort(val);
        }}
        onDenseGridChange={setDenseGrid}
        onClearCategories={() => {
          setLoading(true);
          setSelectedCategories([]);
        }}
        onToggleCategory={(id) =>
          toggleId(selectedCategories, id, setSelectedCategories)
        }
        onOpenMobileFilter={() => setMobileFilterOpen(true)}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="hidden lg:sticky lg:top-24 lg:col-span-3 lg:block lg:self-start">
            {filterPanelNode}
          </aside>

          <div className="space-y-5 lg:col-span-9">
            {hasAnyFilter && (
              <ActiveFilterChips
                query={query}
                categories={categories}
                brands={brands}
                selectedCategories={selectedCategories}
                selectedBrands={selectedBrands}
                minPrice={minPrice}
                maxPrice={maxPrice}
                onClearQuery={() => {
                  setLoading(true);
                  setQuery("");
                }}
                onToggleCategory={(id) =>
                  toggleId(selectedCategories, id, setSelectedCategories)
                }
                onToggleBrand={(id) =>
                  toggleId(selectedBrands, id, setSelectedBrands)
                }
                onClearPrice={() => handlePriceChange("", "")}
                onResetAll={resetFilters}
              />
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
            <div className="flex-1 overflow-y-auto p-4">{filterPanelNode}</div>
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
                <div
                  key={n}
                  className="skeleton aspect-3/4 w-full rounded-2xl"
                />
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
