"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Tag,
  Tags,
  Users,
  X,
} from "lucide-react";

export default function AdminLayoutShell({
  children,
}: {
  children: ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (!j.data || j.data.role !== "admin") {
          router.push("/login");
          return;
        }
        setUsername(j.data.username);
      })
      .catch(() => router.push("/login"));
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const navItems = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
    { href: "/admin/products", label: "Products", icon: Package },
    { href: "/admin/categories", label: "Categories", icon: Tag },
    { href: "/admin/brands", label: "Brands", icon: Tags },
    { href: "/admin/customers", label: "Customers", icon: Users },
  ];

  return (
    <div className="drawer lg:drawer-open min-h-screen bg-base-200">
      <input
        id="admin-drawer"
        type="checkbox"
        className="drawer-toggle"
        checked={sidebarOpen}
        onChange={(e) => setSidebarOpen(e.target.checked)}
      />

      <div className="drawer-content flex flex-col overflow-x-hidden">
        <header className="navbar sticky top-0 z-30 border-b border-base-300 bg-base-100 px-4 sm:px-6">
          <div className="flex-none lg:hidden">
            <label
              htmlFor="admin-drawer"
              aria-label="open sidebar"
              className="btn btn-ghost btn-square btn-sm"
            >
              <Menu className="h-5 w-5" />
            </label>
          </div>
          <div className="flex-1" />
          <div className="flex-none">
            {username && (
              <span className="badge badge-soft badge-primary font-semibold">
                Admin: {username}
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      <div className="drawer-side z-50">
        <label
          htmlFor="admin-drawer"
          aria-label="close sidebar"
          className="drawer-overlay"
        />
        <aside className="flex min-h-full w-64 flex-col justify-between bg-neutral text-neutral-content">
          <div>
            <div className="flex h-16 items-center justify-between border-b border-neutral-content/10 px-5">
              <Link href="/admin" className="flex items-center gap-2.5">
                <img
                  src="/logo.svg"
                  alt="TokoSedia"
                  className="h-8 w-8 rounded-lg"
                />
                <span className="text-base font-bold tracking-tight">
                  TokoSedia Admin
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="btn btn-ghost btn-square btn-xs lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ul className="menu w-full gap-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={
                        active
                          ? "bg-primary font-semibold text-primary-content shadow-sm"
                          : "text-neutral-content/80 hover:bg-neutral-content/10 hover:text-neutral-content"
                      }
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-1 border-t border-neutral-content/10 p-3">
            <Link
              href="/"
              className="btn btn-ghost btn-sm w-full justify-start text-neutral-content/75 hover:text-neutral-content"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Storefront
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-ghost btn-sm w-full justify-start text-error hover:bg-error/15"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
