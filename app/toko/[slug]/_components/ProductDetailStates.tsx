"use client";

import Link from "next/link";
import { Package } from "lucide-react";

export function ProductDetailSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="skeleton aspect-square w-full rounded-3xl" />
      </div>
      <div className="space-y-4 lg:col-span-5">
        <div className="skeleton h-8 w-1/3 rounded-xl" />
        <div className="skeleton h-12 w-4/5 rounded-xl" />
        <div className="skeleton h-16 w-full rounded-2xl" />
        <div className="skeleton h-52 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export function ProductNotFoundState({ message }: { message: string | null }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 bg-base-100 px-6 py-20 text-center">
      <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-base-200 text-base-content/30">
        <Package className="h-8 w-8" />
      </div>
      <h1 className="text-xl font-extrabold">Produk Tidak Ditemukan</h1>
      <p className="mt-1 max-w-md text-sm text-base-content/60">
        {message ??
          "Produk yang Anda cari tidak tersedia atau telah dihapus dari katalog."}
      </p>
      <Link
        href="/toko"
        className="btn btn-primary btn-sm mt-5 rounded-full px-6 font-semibold"
      >
        Jelajahi Katalog
      </Link>
    </div>
  );
}
