"use client";

import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";

export function CartLoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-8">
        <div className="skeleton h-52 w-full rounded-3xl" />
        <div className="skeleton h-48 w-full rounded-3xl" />
      </div>
      <div className="lg:col-span-4">
        <div className="skeleton h-96 w-full rounded-3xl" />
      </div>
    </div>
  );
}

export function CartEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 bg-base-100 px-6 py-24 text-center">
      <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-base-200 text-base-content/30">
        <ShoppingBag className="h-9 w-9" />
      </div>
      <h2 className="text-xl font-extrabold">Tas belanja Anda masih kosong</h2>
      <p className="mt-1.5 max-w-md text-sm text-base-content/60">
        Temukan koleksi pakaian, sneakers, dan aksesoris terbaru di katalog
        resmi kami.
      </p>
      <Link
        href="/toko"
        className="btn btn-primary mt-6 rounded-full px-7 font-bold shadow-sm"
      >
        Jelajahi Katalog
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
