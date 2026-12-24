"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Package,
  TicketPercent,
} from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import { ProductCard, type ProductItem } from "@/src/modules/catalog/client";
import HomeHero from "./_components/HomeHero";

interface CategoryItem {
  id: number;
  name: string;
  imageUrl: string | null;
  previewImageUrl?: string | null;
}

export default function HomePage() {
  const { settings } = useStoreSettings();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [featured, setFeatured] = useState<ProductItem[]>([]);
  const [latest, setLatest] = useState<ProductItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((j) => setCategories(j.data ?? []))
      .catch(() => {})
      .finally(() => setLoadingCats(false));

    fetch("/api/wishlist?idsOnly=true")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (Array.isArray(j?.data)) setWishlistIds(j.data);
      })
      .catch(() => {});

    Promise.all([
      fetch("/api/products?featured=true").then((r) => r.json()),
      fetch("/api/products?sort=newest").then((r) => r.json()),
    ])
      .then(([featJson, latestJson]) => {
        setFeatured(featJson?.data ?? []);
        setLatest((latestJson?.data ?? []).slice(0, 8));
      })
      .catch(() => {})
      .finally(() => setLoadingProducts(false));
  }, []);

  const showcaseProducts = featured.length > 0 ? featured : latest;

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar />

      <HomeHero settings={settings} categories={categories} />

      {/* Editorial Category Showcase */}
      <section className="mx-auto w-full max-w-7xl px-4 pt-16 pb-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-primary">
              Kurasi Gaya
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-base-content sm:text-3xl">
              Eksplorasi Kategori Pilihan
            </h2>
          </div>
          <Link
            href="/toko"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary transition hover:gap-2.5"
          >
            Semua Kategori
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loadingCats ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton h-44 w-full rounded-2xl" />
            ))}
          </div>
        ) : categories.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((cat) => {
              const catImg = cat.imageUrl || cat.previewImageUrl;
              return (
                <Link
                  key={cat.id}
                  href={`/toko?categoryId=${cat.id}`}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-base-300/85 bg-base-100 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg"
                >
                  <div className="flex items-start justify-between">
                    <span className="rounded-full bg-base-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-base-content/60 transition group-hover:bg-primary/10 group-hover:text-primary">
                      Koleksi
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-base-300 text-base-content/50 transition group-hover:border-primary group-hover:bg-primary group-hover:text-primary-content">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>

                  <div className="my-4 flex h-24 items-center justify-center">
                    {catImg ? (
                      <img
                        src={catImg}
                        alt={cat.name}
                        className="max-h-24 w-auto object-contain transition-transform duration-300 group-hover:scale-110"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-base-200 text-base-content/30 transition group-hover:scale-110">
                        <Package className="h-8 w-8" />
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold capitalize tracking-tight text-base-content group-hover:text-primary">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-base-content/55">
                      Lihat produk &rarr;
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* Featured / Curated Products */}
      <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-primary">
              {featured.length > 0 ? "Pilihan Editor" : "Koleksi Terbaru"}
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-base-content sm:text-3xl">
              {featured.length > 0
                ? "Produk Unggulan Minggu Ini"
                : "Baru Hadir di Katalog"}
            </h2>
          </div>
          <Link
            href="/toko"
            className="btn btn-outline btn-sm rounded-full border-base-300 bg-base-100 px-5 font-semibold"
          >
            Lihat Seluruh Katalog
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loadingProducts ? (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton aspect-3/4 w-full rounded-2xl" />
            ))}
          </div>
        ) : showcaseProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {showcaseProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                initialWishlisted={wishlistIds.includes(product.id)}
              />
            ))}
          </div>
        ) : null}
      </section>

      {/* New Arrivals Section (if Featured already occupied top section and more products exist) */}
      {!loadingProducts && featured.length > 0 && latest.length > 0 && (
        <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-base-content/50">
                Rilis Terbaru
              </span>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-base-content">
                Eksplorasi Koleksi Lainnya
              </h2>
            </div>
            <Link
              href="/toko?sort=newest"
              className="text-sm font-bold text-primary hover:underline"
            >
              Lihat Terbaru &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {latest.slice(0, 4).map((product) => (
              <ProductCard
                key={`latest-${product.id}`}
                product={product}
                initialWishlisted={wishlistIds.includes(product.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Promo Voucher & Checkout Callout Banner */}
      <section className="mx-auto w-full max-w-7xl px-4 pt-6 pb-18 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-primary to-neutral p-8 text-primary-content shadow-xl sm:p-12">
          <div className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-accent/25 blur-3xl" />
          <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-primary-content/15 px-3 py-1 text-xs font-bold">
                <TicketPercent className="h-4 w-4 text-accent" />
                <span>Hemat Lebih Banyak Saat Checkout</span>
              </div>
              <h3 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Punya kode voucher promo? Gunakan langsung di halaman keranjang!
              </h3>
              <p className="text-sm text-primary-content/80">
                Nikmati potongan harga instan, simpan banyak alamat pengiriman,
                dan pantau status pesanan secara real-time.
              </p>
            </div>
            <Link
              href="/toko"
              className="btn btn-lg rounded-full border-none bg-base-100 px-7 font-bold text-base-content shadow-md hover:bg-base-200"
            >
              Mulai Belanja
              <ArrowRight className="h-4.5 w-4.5" />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
