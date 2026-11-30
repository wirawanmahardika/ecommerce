"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  LogOut,
  Menu,
  ShoppingCart,
  User,
  X,
} from "lucide-react";

interface NavUser {
  id: string;
  username: string;
  fullname: string;
  role: "user" | "admin";
  avatarUrl?: string | null;
  balance?: number;
}

export default function Navbar({
  cartCountOverride,
}: {
  cartCountOverride?: number;
}) {
  const [user, setUser] = useState<NavUser | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (j.data) {
          setUser(j.data);
          fetch("/api/cart")
            .then((cr) => (cr.ok ? cr.json() : null))
            .then((cj) => {
              if (cj?.data) {
                const total = cj.data.reduce(
                  (acc: number, i: { quantity: number }) => acc + i.quantity,
                  0
                );
                setCartCount(total);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [pathname]);

  const displayCartCount =
    cartCountOverride !== undefined ? cartCountOverride : cartCount;

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCartCount(0);
    router.push("/login");
  };

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/toko", label: "Katalog" },
    { href: "/profile", label: "Profil & Pesanan" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-base-300 bg-base-100/90 backdrop-blur-md">
      <div className="navbar mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="navbar-start">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.svg"
              alt="TokoSedia"
              className="h-9 w-9 rounded-box shadow-sm"
            />
            <span className="text-xl font-bold tracking-tight text-base-content">
              Toko<span className="text-primary">Sedia</span>
            </span>
          </Link>
        </div>

        <div className="navbar-center hidden md:flex">
          <ul className="menu menu-horizontal gap-1 px-1">
            {navLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={
                      active
                        ? "menu-active font-semibold"
                        : "font-medium text-base-content/80"
                    }
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
            {user?.role === "admin" && (
              <li>
                <Link
                  href="/admin"
                  className="bg-neutral font-medium text-neutral-content hover:bg-neutral/90"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Admin
                </Link>
              </li>
            )}
          </ul>
        </div>

        <div className="navbar-end gap-2">
          <Link
            href="/cart"
            className="btn btn-ghost btn-circle"
            aria-label="Keranjang"
          >
            <div className="indicator">
              <ShoppingCart className="h-5 w-5" />
              {displayCartCount > 0 && (
                <span className="badge badge-primary badge-xs indicator-item font-bold">
                  {displayCartCount}
                </span>
              )}
            </div>
          </Link>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/profile"
                className="btn btn-outline btn-sm border-base-300 bg-base-200 font-medium"
              >
                <User className="h-4 w-4 text-primary" />
                <span>{user.username}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="btn btn-ghost btn-square btn-sm text-error hover:bg-error/10"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className="btn btn-ghost btn-sm">
                Masuk
              </Link>
              <Link href="/signup" className="btn btn-primary btn-sm">
                Daftar
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="btn btn-ghost btn-square btn-sm md:hidden"
            aria-label="Menu"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-base-300 bg-base-100 px-4 py-3 md:hidden">
          <ul className="menu w-full gap-1 p-0">
            {navLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={pathname === link.href ? "menu-active" : ""}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            {user?.role === "admin" && (
              <li>
                <Link href="/admin" onClick={() => setMobileOpen(false)}>
                  <LayoutDashboard className="h-4 w-4" />
                  Admin Dashboard
                </Link>
              </li>
            )}
          </ul>
          <div className="divider my-2" />
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-ghost btn-sm w-full justify-start text-error"
            >
              <LogOut className="h-4 w-4" />
              Logout ({user.username})
            </button>
          ) : (
            <div className="flex gap-2">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="btn btn-outline btn-sm flex-1"
              >
                Masuk
              </Link>
              <Link
                href="/signup"
                onClick={() => setMobileOpen(false)}
                className="btn btn-primary btn-sm flex-1"
              >
                Daftar
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
