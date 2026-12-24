"use client";

import Link from "next/link";
import { Compass, Home, ShoppingBag, User } from "lucide-react";

interface MobileBottomDockProps {
  pathname: string;
  isLoggedIn: boolean;
  displayCartCount: number;
}

export default function MobileBottomDock({
  pathname,
  isLoggedIn,
  displayCartCount,
}: MobileBottomDockProps) {
  return (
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
          href={isLoggedIn ? "/cart" : "/login"}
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
          href={isLoggedIn ? "/profile" : "/login"}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
            pathname.startsWith("/profile") || pathname === "/login"
              ? "bg-primary/10 text-primary"
              : "text-base-content/60 hover:text-base-content"
          }`}
        >
          <User className="h-4.5 w-4.5" />
          <span>{isLoggedIn ? "Akun" : "Masuk"}</span>
        </Link>
      </div>
    </nav>
  );
}
