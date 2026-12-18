"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CreditCard,
  Package,
  QrCode,
  ShieldCheck,
  Sparkles,
  TicketPercent,
  Truck,
} from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { formatCurrency } from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import { ProductCard, type ProductItem } from "@/src/modules/catalog/client";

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
      .catch(() => { })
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
      .catch(() => { })
      .finally(() => setLoadingProducts(false));
  }, []);

  const showcaseProducts = featured.length > 0 ? featured : latest;

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar />

      {/* Editorial Bento Hero */}
      <section className="relative overflow-hidden bg-linear-to-br from-neutral via-stone-900 to-neutral text-neutral-content">
        {/* Ambient Mesh Accents */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-112 w-md rounded-full bg-accent/15 blur-3xl" />

        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pt-18 lg:pb-28">
          {/* Left Editorial Copy */}
          <div className="space-y-7 lg:col-span-7">
            {settings.heroBadge && (
              <div className="inline-flex items-center gap-2 rounded-full border border-neutral-content/15 bg-neutral-content/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-neutral-content backdrop-blur-xs">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                <span>{settings.heroBadge}</span>
              </div>
            )}

            <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              {settings.heroTitle}
            </h1>

            {settings.heroSubtitle && (
              <p className="max-w-xl text-base leading-relaxed text-neutral-content/75 sm:text-lg">
                {settings.heroSubtitle}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/toko"
                className="btn btn-primary btn-lg rounded-full px-7 font-bold shadow-lg shadow-primary/25"
              >
                Belanja Sekarang
                <ArrowRight className="h-4.5 w-4.5" />
              </Link>
              <Link
                href="/profile"
                className="btn btn-outline btn-lg rounded-full border-neutral-content/25 px-6 text-neutral-content hover:border-neutral-content hover:bg-neutral-content hover:text-neutral"
              >
                Lacak Pesanan
              </Link>
            </div>

            {/* Quick Category Pills inside Hero */}
            {categories.length > 0 && (
              <div className="space-y-2.5 pt-3">
                <span className="block text-[11px] font-bold uppercase tracking-widest text-neutral-content/45">
                  Pintasan Kategori Populer
                </span>
                <div className="flex flex-wrap gap-2">
                  {categories.slice(0, 6).map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/toko?categoryId=${cat.id}`}
                      className="rounded-full border border-neutral-content/15 bg-neutral-content/5 px-3.5 py-1.5 text-xs font-medium capitalize text-neutral-content/85 transition hover:border-primary hover:bg-primary hover:text-primary-content"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Framed Visual Stage */}
          <div className="relative lg:col-span-5">
            <div className="relative mx-auto max-w-md overflow-hidden rounded-3xl border border-neutral-content/15 bg-linear-to-b from-neutral-content/12 to-neutral-content/4 p-6 shadow-2xl backdrop-blur-sm sm:p-8">
              <div className="flex aspect-4/5 items-center justify-center">
                <img
                  src={settings.heroImageUrl || "/img/hero-fashion.png"}
                  alt={settings.storeName}
                  className="max-h-96 w-auto object-contain drop-shadow-2xl transition-transform duration-500 hover:scale-105"
                />
              </div>

              {/* Floating Trust Chips */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-content/10 bg-neutral/75 px-3.5 py-2.5 backdrop-blur-md">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-success/20 text-success">
                    <BadgeCheck className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-neutral-content">
                      100% Original
                    </p>
                    <p className="truncate text-[10px] text-neutral-content/60">
                      Kurasi resmi pilihan
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-content/10 bg-neutral/75 px-3.5 py-2.5 backdrop-blur-md">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent">
                    <QrCode className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-neutral-content">
                      Bayar Mudah
                    </p>
                    <p className="truncate text-[10px] text-neutral-content/60">
                      COD, Transfer &amp; QRIS
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Bento Value Proposition Strip */}
      <section className="relative z-10 mx-auto -mt-10 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 rounded-3xl border border-base-300/90 bg-base-100 p-4 shadow-lg sm:grid-cols-3 sm:p-6">
          <div className="flex items-start gap-4 rounded-2xl bg-base-200/60 p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
              <Truck className="h-5.5 w-5.5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-base-content/50">
                Tarif Pengiriman
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-base-content tabular-nums">
                {settings.shippingFee === 0
                  ? "Gratis Ongkir"
                  : `Flat ${formatCurrency(settings.shippingFee)}`}
              </p>
              <p className="mt-0.5 text-xs text-base-content/60">
                Pengiriman aman dengan nomor resi terlacak
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl bg-base-200/60 p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
              <CreditCard className="h-5.5 w-5.5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-base-content/50">
                Metode Pembayaran
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-base-content">
                COD &bull; TF &bull; QRIS
              </p>
              <p className="mt-0.5 text-xs text-base-content/60">
                Unggah bukti bayar instan &amp; verifikasi cepat
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl bg-base-200/60 p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-success/12 text-success">
              <ShieldCheck className="h-5.5 w-5.5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-base-content/50">
                Jaminan Belanja
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-base-content">
                Kualitas Terverifikasi
              </p>
              <p className="mt-0.5 text-xs text-base-content/60">
                Ulasan asli dari pembeli yang telah bertransaksi
              </p>
            </div>
          </div>
        </div>
      </section>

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
