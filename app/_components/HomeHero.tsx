"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CreditCard,
  QrCode,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { StoreSettingsData } from "@/src/shared/lib/store-settings";

interface CategoryPillItem {
  id: number;
  name: string;
}

interface HomeHeroProps {
  settings: StoreSettingsData;
  categories: CategoryPillItem[];
}

export default function HomeHero({ settings, categories }: HomeHeroProps) {
  return (
    <>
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
    </>
  );
}
