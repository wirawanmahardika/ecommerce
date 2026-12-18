"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Settings,
  ShoppingBag,
  Tag,
  TicketPercent,
  Users,
  X,
} from "lucide-react";
import { NotificationBell } from "../ui/NotificationBell";
import { ToastProvider } from "../ui/ToastProvider";
import { useStoreSettings } from "../ui/StoreSettingsProvider";

interface HealthState {
  status: "ok" | "degraded" | "error";
  dbLatencyMs?: number;
}

const PAGE_TITLES: Record<string, string> = {
  "/admin": "Ringkasan Operasional",
  "/admin/orders": "Kelola Pesanan",
  "/admin/vouchers": "Kelola Voucher Promo",
  "/admin/products": "Kelola Katalog Produk",
  "/admin/categories": "Kelola Kategori",
  "/admin/brands": "Kelola Brand",
  "/admin/customers": "Kelola Pelanggan",
  "/admin/settings": "Pengaturan Toko",
  "/admin/whatsapp": "Koneksi WhatsApp OTP",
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
      label: "Analitik",
      items: [{ href: "/admin", label: "Ringkasan", icon: LayoutDashboard }],
    },
    {
      label: "Katalog",
      items: [
        { href: "/admin/products", label: "Produk", icon: Package },
        { href: "/admin/categories", label: "Kategori", icon: Tag },
      ],
    },
    {
      label: "Transaksi & Member",
      items: [
        { href: "/admin/orders", label: "Pesanan", icon: ShoppingBag },
        { href: "/admin/vouchers", label: "Voucher", icon: TicketPercent },
        { href: "/admin/customers", label: "Pelanggan", icon: Users },
      ],
    },
    {
      label: "Konfigurasi",
      items: [
        { href: "/admin/settings", label: "Pengaturan Toko", icon: Settings },
        {
          href: "/admin/whatsapp",
          label: "WhatsApp OTP",
          icon: MessageCircle,
        },
      ],
    },
  ];

  const currentTitle = PAGE_TITLES[pathname] ?? "Konsol Admin";

  return (
    <ToastProvider>
      <div className="drawer min-h-screen bg-base-200 lg:drawer-open">
        <input
          id="admin-drawer"
          type="checkbox"
          className="drawer-toggle"
          checked={sidebarOpen}
          onChange={(e) => setSidebarOpen(e.target.checked)}
        />

        <div className="drawer-content flex flex-col overflow-x-hidden">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-base-300/85 bg-base-100/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <label
                htmlFor="admin-drawer"
                aria-label="Buka menu samping"
                className="btn btn-ghost btn-circle btn-sm lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </label>
              <div className="flex items-center gap-1.5 text-sm">
                <span className="hidden text-xs font-semibold text-base-content/45 sm:inline">
                  Konsol Admin
                </span>
                <ChevronRight className="hidden h-3.5 w-3.5 text-base-content/35 sm:inline" />
                <span className="font-extrabold tracking-tight text-base-content">
                  {currentTitle}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              {health && (
                <div
                  className="tooltip tooltip-bottom"
                  data-tip={`Status Sistem: ${health.status}${
                    health.dbLatencyMs != null
                      ? ` • DB ${health.dbLatencyMs}ms`
                      : ""
                  }`}
                >
                  <span
                    className={`badge badge-soft badge-sm gap-1.5 py-2.5 font-bold ${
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
                        ? "Sistem Normal"
                        : health.status === "degraded"
                          ? "Melambat"
                          : "Gangguan"}
                    </span>
                    {health.dbLatencyMs != null && (
                      <span className="hidden font-mono text-[10px] opacity-75 md:inline">
                        {health.dbLatencyMs}ms
                      </span>
                    )}
                  </span>
                </div>
              )}

              <NotificationBell scope="admin" />

              <Link
                href="/"
                className="btn btn-outline btn-xs h-8 gap-1 rounded-full border-base-300 bg-base-100 px-3 font-semibold"
              >
                <span className="hidden sm:inline">Lihat Toko</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>

              {username && (
                <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-primary/12 px-3 text-xs font-extrabold text-primary">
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
            aria-label="Tutup menu samping"
            className="drawer-overlay"
          />
          <aside className="flex min-h-full w-66 flex-col justify-between border-r border-neutral-content/10 bg-neutral text-neutral-content">
            <div>
              <div className="flex h-16 items-center justify-between border-b border-neutral-content/10 px-5">
                <Link href="/admin" className="flex items-center gap-3">
                  <img
                    src={settings.logoUrl || "/logo.svg"}
                    alt={settings.storeName}
                    className="h-9 w-9 rounded-xl border border-neutral-content/15 object-cover"
                  />
                  <div>
                    <span className="block text-base font-extrabold leading-tight tracking-tight">
                      {settings.storeName}
                    </span>
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-accent">
                      Admin Workspace
                    </span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="btn btn-ghost btn-circle btn-xs lg:hidden"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              <div className="space-y-5 p-3.5">
                {navGroups.map((group) => (
                  <div key={group.label}>
                    <p className="mb-1.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-neutral-content/40">
                      {group.label}
                    </p>
                    <ul className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = pathname === item.href;
                        return (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              onClick={() => setSidebarOpen(false)}
                              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all ${
                                active
                                  ? "bg-primary font-bold text-primary-content shadow-sm shadow-primary/25"
                                  : "font-medium text-neutral-content/75 hover:bg-neutral-content/8 hover:text-neutral-content"
                              }`}
                            >
                              <Icon className="h-4 w-4 shrink-0" />
                              <span>{item.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-neutral-content/10 p-3.5">
              <Link
                href="/"
                className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold text-neutral-content/75 transition hover:bg-neutral-content/8 hover:text-neutral-content"
              >
                <span>Buka Storefront</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-error transition hover:bg-error/15"
              >
                <LogOut className="h-4 w-4" />
                Keluar Sesi Admin
              </button>
            </div>
          </aside>
        </div>
      </div>
    </ToastProvider>
  );
}
