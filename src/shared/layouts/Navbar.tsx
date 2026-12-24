"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { NotificationBell } from "../ui/NotificationBell";
import { formatCurrency } from "../lib/utils";
import { useStoreSettings } from "../ui/StoreSettingsProvider";
import type { MiniCartItem, NavUser } from "./navbar/navbar.contract";
import NavbarUserMenu from "./navbar/NavbarUserMenu";
import MiniCartDrawer from "./navbar/MiniCartDrawer";
import MobileBottomDock from "./navbar/MobileBottomDock";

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
              <NavbarUserMenu
                user={user}
                displayCartCount={displayCartCount}
                open={userMenuOpen}
                onToggle={() => setUserMenuOpen((prev) => !prev)}
                onClose={() => setUserMenuOpen(false)}
                onLogout={handleLogout}
              />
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

      {drawerOpen && (
        <MiniCartDrawer
          cartItems={cartItems}
          displayCartCount={displayCartCount}
          shippingFee={settings.shippingFee}
          updatingItemId={updatingItemId}
          onClose={() => setDrawerOpen(false)}
          onQtyChange={handleMiniQtyChange}
        />
      )}

      <MobileBottomDock
        pathname={pathname}
        isLoggedIn={Boolean(user)}
        displayCartCount={displayCartCount}
      />
    </>
  );
}
