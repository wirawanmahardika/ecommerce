"use client";

import Link from "next/link";
import {
  ArrowRight,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { formatCurrency } from "../../lib/utils";
import type { MiniCartItem } from "./navbar.contract";

interface MiniCartDrawerProps {
  cartItems: MiniCartItem[];
  displayCartCount: number;
  shippingFee: number;
  updatingItemId: number | null;
  onClose: () => void;
  onQtyChange: (cartItemId: number, quantity: number) => void;
}

export default function MiniCartDrawer({
  cartItems,
  displayCartCount,
  shippingFee,
  updatingItemId,
  onClose,
  onQtyChange,
}: MiniCartDrawerProps) {
  const miniSubtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-neutral/50 backdrop-blur-xs"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-base-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-base-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShoppingBag className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-base-content">
                Tas Belanja
              </h2>
              <p className="text-xs text-base-content/55">
                {displayCartCount} item siap di-checkout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup keranjang"
            className="btn btn-ghost btn-circle btn-sm"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-base-200 text-base-content/30">
              <ShoppingBag className="h-9 w-9" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-bold">Tas belanja masih kosong</p>
              <p className="text-xs leading-relaxed text-base-content/60">
                Jelajahi katalog koleksi terbaru kami dan tambahkan item favorit
                Anda.
              </p>
            </div>
            <Link
              href="/toko"
              onClick={onClose}
              className="btn btn-primary btn-sm rounded-full px-5"
            >
              Lihat Katalog Produk
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 divide-y divide-base-200 overflow-y-auto px-6">
              {cartItems.map((item) => {
                const busy = updatingItemId === item.id;
                return (
                  <div key={item.id} className="flex gap-3.5 py-4">
                    <Link
                      href={`/toko/${item.slug || item.productId}`}
                      onClick={onClose}
                      className="flex h-20 w-18 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-base-200 bg-base-200/70 p-2"
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <Package className="h-6 w-6 text-base-content/25" />
                      )}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/toko/${item.slug || item.productId}`}
                            onClick={onClose}
                            className="line-clamp-1 text-sm font-semibold hover:text-primary"
                          >
                            {item.name}
                          </Link>
                          {item.variantName && (
                            <span className="mt-0.5 inline-block rounded-md bg-base-200 px-2 py-0.5 text-[11px] font-medium text-base-content/70">
                              {item.variantName}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onQtyChange(item.id, 0)}
                          aria-label="Hapus item"
                          className="text-base-content/40 transition hover:text-error"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-full border border-base-300 bg-base-100 p-0.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onQtyChange(item.id, item.quantity - 1)
                            }
                            className="btn btn-ghost btn-circle btn-xs"
                            aria-label="Kurangi"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-7 text-center text-xs font-bold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={busy || item.quantity >= item.stock}
                            onClick={() =>
                              onQtyChange(item.id, item.quantity + 1)
                            }
                            className="btn btn-ghost btn-circle btn-xs"
                            aria-label="Tambah"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <span className="text-sm font-bold tabular-nums text-base-content">
                          {formatCurrency(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-4 border-t border-base-300 bg-base-200/50 p-6">
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between text-base-content/65">
                  <span>Estimasi Ongkir</span>
                  <span className="font-medium tabular-nums">
                    {shippingFee === 0
                      ? "Gratis"
                      : formatCurrency(shippingFee)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-base font-extrabold text-base-content">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-primary">
                    {formatCurrency(miniSubtotal)}
                  </span>
                </div>
                <p className="text-[11px] text-base-content/55">
                  Kode voucher &amp; metode pembayaran diatur pada langkah
                  checkout.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <Link
                  href="/cart"
                  onClick={onClose}
                  className="btn btn-primary btn-block rounded-xl font-semibold shadow-sm"
                >
                  Lanjut ke Checkout
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn btn-ghost btn-sm rounded-xl text-xs font-medium text-base-content/70"
                >
                  Lanjut Belanja
                </button>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
