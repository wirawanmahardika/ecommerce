"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  Compass,
  Home,
  LogOut,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  Truck,
  User,
  X,
} from "lucide-react";
import { NotificationBell } from "../ui/NotificationBell";
import { formatCurrency } from "../lib/utils";
import { useStoreSettings } from "../ui/StoreSettingsProvider";

interface NavUser {
  id: string;
  username: string;
  fullname: string;
  avatarUrl?: string | null;
  role?: string;
}

interface MiniCartItem {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
  name: string;
  slug: string;
  variantName: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
}

export function notifyCartUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("tokosedia:cart-updated"));
  }
}

export default function Navbar({
  cartCountOverride,
}: {
  cartCountOverride?: number;
}) {
  const [user, setUser] = useState<NavUser | null>(null);
  const [cartItems, setCartItems] = useState<MiniCartItem[]>([]);
  const [cartCount, setCartCount] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);
  const [searchOpenMobile, setSearchOpenMobile] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const { settings } = useStoreSettings();
  const pathname = usePathname();
  const router = useRouter();

  const syncCart = useCallback(() => {
    fetch("/api/cart")
      .then((cr) => (cr.ok ? cr.json() : null))
      .then((cj) => {
        if (cj?.data && Array.isArray(cj.data)) {
          const rows = cj.data as MiniCartItem[];
          setCartItems(rows);
          const total = rows.reduce((acc, i) => acc + i.quantity, 0);
          setCartCount(total);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.data) {
          setUser(j.data);
          syncCart();
        } else {
          setUser(null);
          setCartItems([]);
          setCartCount(0);
        }
      })
      .catch(() => {});
  }, [pathname, syncCart]);

  useEffect(() => {
    const handler = () => {
      syncCart();
    };
    window.addEventListener("tokosedia:cart-updated", handler);
    return () => window.removeEventListener("tokosedia:cart-updated", handler);
  }, [syncCart]);

  const displayCartCount =
    cartCountOverride !== undefined ? cartCountOverride : cartCount;

  const miniSubtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCartItems([]);
    setCartCount(0);
    router.push("/login");
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpenMobile(false);
    if (trimmed) {
      router.push(`/toko?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/toko");
    }
  };

  const handleMiniQtyChange = async (cartItemId: number, quantity: number) => {
    setUpdatingItemId(cartItemId);
    try {
      if (quantity <= 0) {
        await fetch(`/api/cart?cartItemId=${cartItemId}`, {
          method: "DELETE",
        });
      } else {
        await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cartItemId, quantity }),
        });
      }
      syncCart();
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleOpenCart = () => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (pathname === "/cart") return;
    syncCart();
    setDrawerOpen(true);
  };

  const navLinks = [
    { href: "/", label: "Beranda" },
    { href: "/toko", label: "Katalog" },
    ...(user ? [{ href: "/profile", label: "Pesanan & Akun" }] : []),
  ];

  const initials = user?.fullname
    ? user.fullname
        .split(" ")
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : "U";

  return (
    <>
      {/* Top Announcement Bar */}
      <div className="bg-neutral text-neutral-content">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-medium text-neutral-content/85">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span className="truncate">
              {settings.heroBadge || "Koleksi Kurasi Original"} &bull;{" "}
              {settings.shippingFee === 0
                ? "Promo Gratis Ongkir ke Seluruh Indonesia"
                : `Ongkir Flat ${formatCurrency(settings.shippingFee)} Se-Indonesia`}
            </span>
          </div>
          <div className="hidden items-center gap-4 text-neutral-content/70 md:flex">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-primary" />
              Pengiriman Terlacak
            </span>
            <span className="text-neutral-content/25">|</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              COD &bull; Transfer &bull; QRIS
            </span>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-base-300/80 bg-base-100/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-18 sm:px-6 lg:px-8">
          {/* Brand */}
          <div className="flex items-center gap-6">
            <Link href="/" className="group flex items-center gap-2.5">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-base-300 bg-base-200 shadow-2xs transition-transform duration-200 group-hover:scale-105">
                <img
                  src={settings.logoUrl || "/logo.svg"}
                  alt={settings.storeName}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-extrabold leading-none tracking-tight text-base-content sm:text-xl">
                  {settings.storeName}
                </span>
                {settings.storeTagline && (
                  <span className="mt-0.5 hidden text-[11px] font-medium tracking-wide text-base-content/50 sm:block">
                    {settings.storeTagline}
                  </span>
                )}
              </div>
            </Link>

            {/* Desktop Nav Pills */}
            <nav className="hidden items-center gap-1 lg:flex">
              {navLinks.map((link) => {
                const active =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`rounded-full px-4 py-2 text-sm transition-all ${
                      active
                        ? "bg-neutral font-semibold text-neutral-content shadow-2xs"
                        : "font-medium text-base-content/70 hover:bg-base-200 hover:text-base-content"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Global Search Bar (Desktop & Tablet) */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden max-w-md flex-1 md:block"
          >
            <label className="flex h-10.5 w-full items-center gap-2.5 rounded-full border border-base-300 bg-base-200/70 px-4 text-sm transition-all focus-within:border-primary focus-within:bg-base-100 focus-within:ring-2 focus-within:ring-primary/15">
              <Search className="h-4 w-4 shrink-0 text-base-content/45" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari sneakers, kemeja, jaket, aksesoris..."
                className="w-full min-w-0 grow bg-transparent text-sm text-base-content placeholder:text-base-content/45 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Bersihkan pencarian"
                  className="text-base-content/40 hover:text-base-content"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
          </form>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpenMobile((v) => !v)}
              aria-label="Cari produk"
              className="btn btn-ghost btn-circle btn-sm md:hidden"
            >
              <Search className="h-5 w-5" />
            </button>

            {user && <NotificationBell scope="customer" />}

            {user && (
              <button
                type="button"
                onClick={handleOpenCart}
                aria-label="Keranjang Belanja"
                className="btn btn-ghost relative h-10.5 rounded-full border border-base-300/80 bg-base-100 px-3.5 hover:border-primary/40 hover:bg-primary/5"
              >
                <ShoppingBag className="h-4.5 w-4.5 text-base-content" />
                <span className="hidden text-xs font-semibold sm:inline">
                  Keranjang
                </span>
                {displayCartCount > 0 && (
                  <span className="badge badge-primary badge-xs min-w-5 font-bold tabular-nums">
                    {displayCartCount}
                  </span>
                )}
              </button>
            )}

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  className="flex h-10.5 items-center gap-2 rounded-full border border-base-300/90 bg-base-100 py-1 pr-3 pl-1.5 text-left transition hover:border-primary/40 hover:bg-base-200/60"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullname}
                      className="h-7.5 w-7.5 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-7.5 w-7.5 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                      {initials}
                    </span>
                  )}
                  <span className="hidden max-w-28 truncate text-xs font-semibold text-base-content sm:inline">
                    {user.username}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-base-content/50" />
                </button>

                {userMenuOpen && (
                  <>
                    <div
                      onClick={() => setUserMenuOpen(false)}
                      className="fixed inset-0 z-40"
                    />
                    <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-base-300 bg-base-100 p-2 shadow-xl">
                      <div className="border-b border-base-200 px-3 py-2.5">
                        <p className="truncate text-sm font-bold text-base-content">
                          {user.fullname}
                        </p>
                        <p className="truncate text-xs text-base-content/55">
                          @{user.username}
                        </p>
                      </div>
                      <div className="space-y-0.5 py-1.5">
                        <Link
                          href="/profile?tab=orders"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-base-content/85 transition hover:bg-base-200"
                        >
                          <Package className="h-4 w-4 text-primary" />
                          Pesanan Saya
                        </Link>
                        <Link
                          href="/profile?tab=addresses"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-base-content/85 transition hover:bg-base-200"
                        >
                          <MapPin className="h-4 w-4 text-primary" />
                          Buku Alamat
                        </Link>
                        <Link
                          href="/profile?tab=account"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-base-content/85 transition hover:bg-base-200"
                        >
                          <User className="h-4 w-4 text-primary" />
                          Pengaturan Profil
                        </Link>
                        <Link
                          href="/cart"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-base-content/85 transition hover:bg-base-200"
                        >
                          <span className="flex items-center gap-2.5">
                            <ShoppingCart className="h-4 w-4 text-primary" />
                            Halaman Checkout
                          </span>
                          {displayCartCount > 0 && (
                            <span className="badge badge-soft badge-primary badge-xs font-bold">
                              {displayCartCount}
                            </span>
                          )}
                        </Link>
                      </div>
                      <div className="border-t border-base-200 pt-1.5">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-error transition hover:bg-error/10"
                        >
                          <LogOut className="h-4 w-4" />
                          Keluar Akun
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="btn btn-ghost btn-sm rounded-full font-semibold"
                >
                  Masuk
                </Link>
                <Link
                  href="/signup"
                  className="btn btn-primary btn-sm rounded-full px-4 font-semibold shadow-2xs"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Mobile Search Bar */}
        {searchOpenMobile && (
          <div className="border-t border-base-200 bg-base-100 px-4 py-3 md:hidden">
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <label className="flex h-10 flex-1 items-center gap-2 rounded-full border border-base-300 bg-base-200/80 px-3.5 text-sm focus-within:border-primary focus-within:bg-base-100">
                <Search className="h-4 w-4 shrink-0 text-base-content/50" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari produk impianmu..."
                  className="w-full min-w-0 grow bg-transparent text-sm focus:outline-none"
                />
              </label>
              <button
                type="submit"
                className="btn btn-primary btn-sm h-10 rounded-full px-4"
              >
                Cari
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Slide-Over Mini-Cart Drawer */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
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
                onClick={() => setDrawerOpen(false)}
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
                    Jelajahi katalog koleksi terbaru kami dan tambahkan item
                    favorit Anda.
                  </p>
                </div>
                <Link
                  href="/toko"
                  onClick={() => setDrawerOpen(false)}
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
                          onClick={() => setDrawerOpen(false)}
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
                                onClick={() => setDrawerOpen(false)}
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
                              onClick={() => handleMiniQtyChange(item.id, 0)}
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
                                  handleMiniQtyChange(item.id, item.quantity - 1)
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
                                  handleMiniQtyChange(item.id, item.quantity + 1)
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
                        {settings.shippingFee === 0
                          ? "Gratis"
                          : formatCurrency(settings.shippingFee)}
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
                      onClick={() => setDrawerOpen(false)}
                      className="btn btn-primary btn-block rounded-xl font-semibold shadow-sm"
                    >
                      Lanjut ke Checkout
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(false)}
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
      )}

      {/* Mobile Floating Bottom Navigation Dock */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-base-300/90 bg-base-100/95 px-2 py-1.5 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
              pathname === "/"
                ? "bg-primary/10 text-primary"
                : "text-base-content/60 hover:text-base-content"
            }`}
          >
            <Home className="h-4.5 w-4.5" />
            <span>Beranda</span>
          </Link>

          <Link
            href="/toko"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
              pathname.startsWith("/toko")
                ? "bg-primary/10 text-primary"
                : "text-base-content/60 hover:text-base-content"
            }`}
          >
            <Compass className="h-4.5 w-4.5" />
            <span>Katalog</span>
          </Link>

          <Link
            href={user ? "/cart" : "/login"}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
              pathname === "/cart"
                ? "bg-primary/10 text-primary"
                : "text-base-content/60 hover:text-base-content"
            }`}
          >
            <div className="relative">
              <ShoppingBag className="h-4.5 w-4.5" />
              {displayCartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-content tabular-nums">
                  {displayCartCount}
                </span>
              )}
            </div>
            <span>Keranjang</span>
          </Link>

          <Link
            href={user ? "/profile" : "/login"}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
              pathname.startsWith("/profile") || pathname === "/login"
                ? "bg-primary/10 text-primary"
                : "text-base-content/60 hover:text-base-content"
            }`}
          >
            <User className="h-4.5 w-4.5" />
            <span>{user ? "Akun" : "Masuk"}</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
