"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  Package,
  ShieldCheck,
  Sparkles,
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

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((j) => setCategories(j.data ?? []))
      .catch(() => { });

    fetch("/api/products?featured=true")
      .then((r) => r.json())
      .then((j) => setFeatured(j.data ?? []))
      .catch(() => { });
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar />

      {/* Hero Section */}
      <section className="hero relative overflow-hidden bg-linear-to-br from-neutral via-teal-950 to-neutral text-neutral-content">
        <div className="hero-content mx-auto w-full max-w-7xl flex-col-reverse gap-10 px-4 py-16 sm:px-6 lg:flex-row lg:justify-between lg:px-8 lg:py-24">
          <div className="max-w-xl space-y-6">
            {settings.heroBadge && (
              <div className="badge badge-soft badge-accent gap-2 px-3.5 py-3 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5" />
                {settings.heroBadge}
              </div>
            )}
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              {settings.heroTitle}
            </h1>
            {settings.heroSubtitle && (
              <p className="text-base leading-relaxed text-neutral-content/75 sm:text-lg">
                {settings.heroSubtitle}
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/toko" className="btn btn-primary btn-lg gap-2 shadow-lg">
                Jelajahi Katalog
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/profile"
                className="btn btn-outline btn-lg border-neutral-content/25 text-neutral-content hover:bg-neutral-content/10"
              >
                Cek Pesanan Saya
              </Link>
            </div>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="absolute h-72 w-72 rounded-full bg-primary/25 blur-3xl" />
            <img
              src={settings.heroImageUrl || "/img/hero-fashion.png"}
              alt={settings.storeName}
              className="relative z-10 max-h-96 w-auto object-contain drop-shadow-2xl"
            />
          </div>
        </div>
      </section>

      {/* Value Props */}
      <section className="border-b border-base-300 bg-base-100">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="stats stats-vertical w-full lg:stats-horizontal">
            <div className="stat px-4 py-4">
              <div className="stat-figure text-primary">
                <div className="flex h-11 w-11 items-center justify-center rounded-box bg-primary/10">
                  <Truck className="h-5 w-5" />
                </div>
              </div>
              <div className="stat-title text-xs">Ongkos Kirim Flat</div>
              <div className="stat-value text-base font-bold">
                {settings.shippingFee === 0
                  ? "Gratis Ongkir"
                  : formatCurrency(settings.shippingFee)}
              </div>
              <div className="stat-desc">Cepat, aman, dan terlacak real-time</div>
            </div>

            <div className="stat px-4 py-4">
              <div className="stat-figure text-accent">
                <div className="flex h-11 w-11 items-center justify-center rounded-box bg-accent/15">
                  <CreditCard className="h-5 w-5" />
                </div>
              </div>
              <div className="stat-title text-xs">Pembayaran Fleksibel</div>
              <div className="stat-value text-base font-bold">
                COD / TF / QRIS
              </div>
              <div className="stat-desc">
                Validasi bukti bayar cepat & aman
              </div>
            </div>

            <div className="stat px-4 py-4">
              <div className="stat-figure text-success">
                <div className="flex h-11 w-11 items-center justify-center rounded-box bg-success/10">
                  <ShieldCheck className="h-5 w-5" />
                </div>
              </div>
              <div className="stat-title text-xs">Keaslian Terjamin</div>
              <div className="stat-value text-base font-bold">100% Original</div>
              <div className="stat-desc">Garansi resmi dari brand ternama</div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-bold text-base-content">
                Kategori Pilihan
              </h2>
              <p className="mt-1 text-sm text-base-content/60">
                Temukan produk sesuai gaya yang kamu cari
              </p>
            </div>
            <Link href="/toko" className="link link-primary text-sm font-semibold">
              Lihat Semua &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {categories.map((cat) => {
              const catImg = cat.imageUrl || cat.previewImageUrl;
              return (
                <Link
                  key={cat.id}
                  href={`/toko?categoryId=${cat.id}`}
                  className="card card-border group bg-base-100 shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
                >
                  <div className="card-body items-center justify-center gap-3 p-6 text-center">
                    {catImg ? (
                      <img
                        src={catImg}
                        alt={cat.name}
                        className="h-20 w-20 object-contain transition-transform group-hover:scale-110"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-box bg-base-200 text-base-content/30 transition-transform group-hover:scale-110">
                        <Package className="h-9 w-9" />
                      </div>
                    )}
                    <span className="text-sm font-semibold capitalize">
                      {cat.name}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured Products */}
      {featured.length > 0 && (
        <section className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-bold text-base-content">
                Produk Unggulan
              </h2>
              <p className="mt-1 text-sm text-base-content/60">
                Item paling diminati minggu ini
              </p>
            </div>
            <Link href="/toko" className="link link-primary text-sm font-semibold">
              Semua Produk &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      <Footer />
    </div>
  );
}
