"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import Navbar from "@/src/components/store/Navbar";
import Footer from "@/src/components/store/Footer";
import ProductCard, { ProductItem } from "@/src/components/store/ProductCard";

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

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (selectedCategories.length > 0)
      params.set("categoryIds", selectedCategories.join(","));
    if (selectedBrands.length > 0)
      params.set("brandIds", selectedBrands.join(","));
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (sort) params.set("sort", sort);

    try {
      const res = await fetch(`/api/products?${params.toString()}`);
      const json = await res.json();
      setProducts(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }, [query, selectedCategories, selectedBrands, minPrice, maxPrice, sort]);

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
    fetchProducts();
  }, [fetchProducts]);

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

  const FilterPanel = (
    <div className="card card-border bg-base-100 shadow-sm">
      <div className="card-body space-y-5 p-5">
        <div className="flex items-center justify-between">
          <h2 className="card-title text-base">Filter</h2>
          <button
            type="button"
            onClick={resetFilters}
            className="btn btn-link btn-xs px-0 text-primary no-underline hover:underline"
          >
            Reset
          </button>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
            Kategori
          </h3>
          <div className="space-y-2">
            {categories.map((cat) => (
              <label
                key={cat.id}
                className="label cursor-pointer justify-start gap-2.5 p-0 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(cat.id)}
                  onChange={() =>
                    toggleId(selectedCategories, cat.id, setSelectedCategories)
                  }
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span className="capitalize">{cat.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="divider my-0" />

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
            Brand
          </h3>
          <div className="space-y-2">
            {brands.map((brand) => (
              <label
                key={brand.id}
                className="label cursor-pointer justify-start gap-2.5 p-0 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedBrands.includes(brand.id)}
                  onChange={() =>
                    toggleId(selectedBrands, brand.id, setSelectedBrands)
                  }
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span className="capitalize">{brand.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="divider my-0" />

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
            Rentang Harga (Rp)
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              placeholder="Min"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="input input-bordered input-sm w-full"
            />
            <input
              type="number"
              placeholder="Max"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="input input-bordered input-sm w-full"
            />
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
              <Search className="h-4 w-4 text-base-content/50" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari produk..."
                className="grow"
              />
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
              className="btn btn-outline bg-base-100 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filter
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
          <aside className="hidden lg:block">{FilterPanel}</aside>

          <div className="lg:col-span-3">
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
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 lg:hidden">
          <div className="h-full w-80 overflow-y-auto bg-base-200 p-4">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-bold">Filter Produk</span>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
