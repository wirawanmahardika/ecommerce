"use client";

import Link from "next/link";
import { Heart, Package } from "lucide-react";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { WishlistItemRow } from "./profile.contract";

interface WishlistTabProps {
  wishlist: WishlistItemRow[];
  onRemove: (productId: number) => void;
}

export function WishlistTab({ wishlist, onRemove }: WishlistTabProps) {
  return (
    <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-4">
        <div>
          <h2 className="text-lg font-extrabold">Wishlist Produk Tersimpan</h2>
          <p className="text-xs text-base-content/60">
            Produk favorit yang Anda simpan untuk dibeli nanti
          </p>
        </div>
        <Link
          href="/toko"
          className="btn btn-outline btn-sm rounded-full border-base-300 px-4 font-bold"
        >
          Jelajahi Katalog
        </Link>
      </div>

      {wishlist.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-base-300 py-16 text-center">
          <Heart className="mb-2 h-9 w-9 text-base-content/25" />
          <p className="text-sm font-bold">Belum ada produk di wishlist</p>
          <p className="mt-1 max-w-sm text-xs text-base-content/60">
            Klik ikon hati pada produk di katalog untuk menyimpannya di sini.
          </p>
          <Link
            href="/toko"
            className="btn btn-primary btn-sm mt-4 rounded-full px-5 font-bold"
          >
            Mulai Belanja
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wishlist.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-3.5 rounded-2xl border border-base-300 p-3.5 transition hover:border-primary/40"
            >
              <Link
                href={`/toko/${item.slug || item.id}`}
                className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-base-200 bg-base-200/70 p-2"
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <Package className="h-7 w-7 text-base-content/25" />
                )}
              </Link>
              <div className="min-w-0 flex-1 space-y-1">
                <Link
                  href={`/toko/${item.slug || item.id}`}
                  className="line-clamp-2 text-sm font-bold hover:text-primary"
                >
                  {item.name}
                </Link>
                <p className="text-sm font-extrabold text-primary tabular-nums">
                  {formatCurrency(item.price)}
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <Link
                    href={`/toko/${item.slug || item.id}`}
                    className="btn btn-primary btn-xs rounded-full font-bold"
                  >
                    Lihat Produk
                  </Link>
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    className="btn btn-ghost btn-xs rounded-full text-error"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
