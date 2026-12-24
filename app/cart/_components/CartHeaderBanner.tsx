"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface CartHeaderBannerProps {
  hasItems: boolean;
}

export default function CartHeaderBanner({ hasItems }: CartHeaderBannerProps) {
  return (
    <div className="border-b border-base-300/80 bg-base-100">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <nav className="mb-2 flex items-center gap-1.5 text-xs font-medium text-base-content/55">
          <Link href="/" className="hover:text-primary">
            Beranda
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href="/toko" className="hover:text-primary">
            Katalog
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-base-content">
            Keranjang &amp; Checkout
          </span>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Keranjang &amp; Checkout
            </h1>
            <p className="mt-1 text-sm text-base-content/60">
              Selesaikan pesanan Anda dalam satu halaman yang ringkas dan aman.
            </p>
          </div>
          {hasItems && (
            <Link
              href="/toko"
              className="text-xs font-bold text-primary hover:underline"
            >
              + Tambah Produk Lainnya
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
