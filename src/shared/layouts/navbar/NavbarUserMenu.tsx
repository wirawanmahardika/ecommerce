"use client";

import Link from "next/link";
import {
  ChevronDown,
  LogOut,
  MapPin,
  Package,
  ShoppingCart,
  User,
} from "lucide-react";
import type { NavUser } from "./navbar.contract";

interface NavbarUserMenuProps {
  user: NavUser;
  displayCartCount: number;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onLogout: () => void;
}

export default function NavbarUserMenu({
  user,
  displayCartCount,
  open,
  onToggle,
  onClose,
  onLogout,
}: NavbarUserMenuProps) {
  const initials = user.fullname
    ? user.fullname
        .split(" ")
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : "U";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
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

      {open && (
        <>
          <div onClick={onClose} className="fixed inset-0 z-40" />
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
                onClick={onClose}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-base-content/85 transition hover:bg-base-200"
              >
                <Package className="h-4 w-4 text-primary" />
                Pesanan Saya
              </Link>
              <Link
                href="/profile?tab=addresses"
                onClick={onClose}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-base-content/85 transition hover:bg-base-200"
              >
                <MapPin className="h-4 w-4 text-primary" />
                Buku Alamat
              </Link>
              <Link
                href="/profile?tab=account"
                onClick={onClose}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-base-content/85 transition hover:bg-base-200"
              >
                <User className="h-4 w-4 text-primary" />
                Pengaturan Profil
              </Link>
              <Link
                href="/cart"
                onClick={onClose}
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
                onClick={onLogout}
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
  );
}
