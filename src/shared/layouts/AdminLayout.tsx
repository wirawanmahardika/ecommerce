"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Tag,
  TicketPercent,
  Users,
  X,
} from "lucide-react";
import { ToastProvider } from "../ui/ToastProvider";
import { useStoreSettings } from "../ui/StoreSettingsProvider";

interface HealthState {
  status: "ok" | "degraded" | "error";
  dbLatencyMs?: number;
}

const PAGE_TITLES: Record<string, string> = {
  "/admin": "Dashboard Overview",
  "/admin/orders": "Kelola Pesanan",
  "/admin/vouchers": "Kelola Voucher",
  "/admin/products": "Kelola Produk",
  "/admin/categories": "Kelola Kategori",
  "/admin/brands": "Kelola Brand",
  "/admin/customers": "Kelola Customer",
  "/admin/settings": "Pengaturan Toko",
};

export default function AdminLayoutShell({
  children,
}: {
  children: ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthState | null>(null);
  const { settings } = useStoreSettings();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    fetch("/api/admin/auth/me")
      .then((r) => r.json())
      .then((j) => {
        if (!j.data) {
          router.push("/admin-login");
          return;
        }
        setUsername(j.data.username);
      })
      .catch(() => router.push("/admin-login"));
  }, [router]);

  useEffect(() => {
    let active = true;
    const checkHealth = () => {
      fetch("/api/health")
        .then((r) => r.json())
        .then((j) => {
          if (!active || !j?.data) return;
          setHealth({
            status: j.data.status,
            dbLatencyMs: j.data.checks?.database?.latencyMs,
          });
        })
        .catch(() => {
          if (active) setHealth({ status: "error" });
        });
    };

    checkHealth();
    const timer = setInterval(checkHealth, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin-login");
  };

  const navGroups = [
    {
      label: "Utama",
      items: [{ href: "/admin", label: "Overview", icon: LayoutDashboard }],
    },
    {
      label: "Katalog",
      items: [
        { href: "/admin/products", label: "Products", icon: Package },
        { href: "/admin/categories", label: "Categories", icon: Tag },
      ],
    },
    {
      label: "Transaksi & Pengguna",
      items: [
        { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
        { href: "/admin/vouchers", label: "Vouchers", icon: TicketPercent },
        { href: "/admin/customers", label: "Customers", icon: Users },
      ],
    },
    {
      label: "Sistem",
      items: [
        { href: "/admin/settings", label: "Pengaturan Toko", icon: Settings },
      ],
    },
  ];

  const currentTitle = PAGE_TITLES[pathname] ?? "Admin Panel";

  return (
    <ToastProvider>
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
            <div className="flex items-center gap-3 flex-1">
              <label
                htmlFor="admin-drawer"
                aria-label="open sidebar"
                className="btn btn-ghost btn-square btn-sm lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </label>
              <div className="flex items-center gap-2 text-sm">
                <span className="hidden text-base-content/50 sm:inline">
                  Admin
                </span>
                <span className="hidden text-base-content/40 sm:inline">/</span>
                <span className="font-semibold text-base-content">
                  {currentTitle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {health && (
                <div
                  className="tooltip tooltip-bottom"
                  data-tip={`System: ${health.status}${
                    health.dbLatencyMs != null
                      ? ` • DB ${health.dbLatencyMs}ms`
                      : ""
                  }`}
                >
                  <span
                    className={`badge badge-soft badge-sm gap-1.5 font-medium ${
                      health.status === "ok"
                        ? "badge-success"
                        : health.status === "degraded"
                          ? "badge-warning"
                          : "badge-error"
                    }`}
                  >
                    <Activity className="h-3 w-3" />
                    <span className="hidden sm:inline">
                      {health.status === "ok"
                        ? "Healthy"
                        : health.status === "degraded"
                          ? "Degraded"
                          : "Unhealthy"}
                    </span>
                  </span>
                </div>
              )}

              {username && (
                <span className="badge badge-soft badge-primary font-semibold">
                  @{username}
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
                    src={settings.logoUrl || "/logo.svg"}
                    alt={settings.storeName}
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                  <div>
                    <span className="block text-base font-bold leading-tight tracking-tight">
                      {settings.storeName}
                    </span>
                    <span className="block text-[10px] uppercase tracking-widest text-neutral-content/50">
                      Admin Console
                    </span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="btn btn-ghost btn-square btn-xs lg:hidden"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 p-3">
                {navGroups.map((group) => (
                  <div key={group.label}>
                    <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-content/40">
                      {group.label}
                    </p>
                    <ul className="menu w-full gap-1 p-0">
                      {group.items.map((item) => {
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
                ))}
              </div>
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
                className="btn btn-ghost btn-sm w-full justify-start text-error/85 hover:bg-error/10 hover:text-error"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      </div>
    </ToastProvider>
  );
}
