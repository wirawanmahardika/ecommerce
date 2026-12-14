"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Clock,
  DollarSign,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import StatusBadge from "@/src/components/admin/StatusBadge";
import { formatCurrency, formatDate } from "@/src/lib/utils";

interface StatsData {
  customers: number;
  products: number;
  categories: number;
  brands: number;
  orders: number;
  revenue: number;
  avgOrderValue: number;
  pendingOrders: number;
  lowStockCount: number;
  ordersByStatus: Array<{ status: string; count: number }>;
  revenueByDay: Array<{ date: string; revenue: number; orders: number }>;
  lowStockProducts: Array<{
    id: number;
    name: string;
    stock: number;
    price: number;
    imageUrl: string | null;
  }>;
  recentOrders: Array<{
    id: number;
    status: string;
    totalAmount: number;
    createdAt: string;
    user?: { username: string; fullname: string } | null;
    items: Array<{ id: number }>;
  }>;
}

const STATUS_BAR_COLOR: Record<string, string> = {
  pending: "progress-warning",
  processing: "progress-info",
  shipped: "progress-primary",
  delivered: "progress-accent",
  completed: "progress-success",
  cancelled: "progress-error",
};

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setStats(j.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    {
      label: "Total Pendapatan",
      value: formatCurrency(stats?.revenue ?? 0),
      sub: `Rata-rata ${formatCurrency(stats?.avgOrderValue ?? 0)} / order`,
      icon: DollarSign,
      color: "bg-success/10 text-success",
    },
    {
      label: "Total Pesanan",
      value: String(stats?.orders ?? 0),
      sub: `${stats?.pendingOrders ?? 0} menunggu diproses`,
      icon: ShoppingBag,
      color: "bg-primary/10 text-primary",
    },
    {
      label: "Total Produk",
      value: String(stats?.products ?? 0),
      sub: `${stats?.lowStockCount ?? 0} stok menipis (<= 5)`,
      icon: Package,
      color: "bg-warning/15 text-warning",
    },
    {
      label: "Total Customer",
      value: String(stats?.customers ?? 0),
      sub: `${stats?.categories ?? 0} kategori • ${stats?.brands ?? 0} brand`,
      icon: Users,
      color: "bg-info/10 text-info",
    },
  ];

  const maxDailyRevenue = Math.max(
    ...(stats?.revenueByDay?.map((d) => d.revenue) ?? [0]),
    1
  );
  const totalStatusCount = Math.max(
    stats?.ordersByStatus?.reduce((acc, s) => acc + s.count, 0) ?? 0,
    1
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">Dashboard Overview</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Ringkasan performa toko, tren pendapatan, dan status operasional.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/orders" className="btn btn-outline btn-sm border-base-300">
            Kelola Pesanan
          </Link>
          <Link href="/admin/products" className="btn btn-primary btn-sm">
            + Tambah Produk
          </Link>
        </div>
      </div>

      {!loading && ((stats?.pendingOrders ?? 0) > 0 || (stats?.lowStockCount ?? 0) > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(stats?.pendingOrders ?? 0) > 0 && (
            <Link
              href="/admin/orders"
              className="alert border border-warning/30 bg-warning/10 text-base-content transition hover:bg-warning/15"
            >
              <Clock className="h-5 w-5 text-warning" />
              <div className="text-sm">
                <span className="font-semibold">
                  {stats?.pendingOrders} pesanan pending
                </span>{" "}
                menunggu konfirmasi & pemrosesan.
              </div>
            </Link>
          )}
          {(stats?.lowStockCount ?? 0) > 0 && (
            <Link
              href="/admin/products"
              className="alert border border-error/30 bg-error/10 text-base-content transition hover:bg-error/15"
            >
              <AlertTriangle className="h-5 w-5 text-error" />
              <div className="text-sm">
                <span className="font-semibold">
                  {stats?.lowStockCount} produk stok menipis
                </span>{" "}
                (&le; 5 unit tersisa). Segera restock.
              </div>
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="stats border border-base-300 bg-base-100 shadow-sm"
            >
              <div className="stat p-5">
                <div className="stat-figure">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-box ${c.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <div className="stat-title text-xs font-medium">{c.label}</div>
                <div className="stat-value text-2xl font-bold">
                  {loading ? (
                    <span className="skeleton inline-block h-7 w-24" />
                  ) : (
                    c.value
                  )}
                </div>
                <div className="stat-desc mt-1 text-xs">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card card-border bg-base-100 shadow-sm lg:col-span-2">
          <div className="card-body p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                <h2 className="card-title text-base">Pendapatan 7 Hari Terakhir</h2>
              </div>
              <span className="text-xs text-base-content/50">Harian</span>
            </div>

            <div className="flex h-48 items-end gap-2 sm:gap-4">
              {(stats?.revenueByDay ?? []).map((day) => {
                const heightPct = Math.max(
                  Math.round((day.revenue / maxDailyRevenue) * 100),
                  day.revenue > 0 ? 8 : 2
                );
                const label = day.date.slice(5);
                return (
                  <div
                    key={day.date}
                    className="group flex flex-1 flex-col items-center gap-2"
                  >
                    <div
                      className="tooltip tooltip-top flex h-36 w-full items-end justify-center"
                      data-tip={`${day.date}: ${formatCurrency(day.revenue)} (${day.orders} order)`}
                    >
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-10 rounded-t-md transition-all ${
                          day.revenue > 0
                            ? "bg-primary/85 group-hover:bg-primary"
                            : "bg-base-300/60"
                        }`}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-base-content/60">
                      {label}
                    </span>
                  </div>
                );
              })}
              {(!stats || stats.revenueByDay.length === 0) && (
                <div className="flex h-full w-full items-center justify-center text-sm text-base-content/50">
                  Memuat data grafik...
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="card card-border bg-base-100 shadow-sm">
          <div className="card-body p-6">
            <h2 className="card-title text-base">Distribusi Status Order</h2>
            <div className="mt-3 space-y-3">
              {(stats?.ordersByStatus ?? []).map((s) => {
                const pct = Math.round((s.count / totalStatusCount) * 100);
                return (
                  <div key={s.status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <StatusBadge status={s.status} />
                      <span className="font-semibold">
                        {s.count} ({pct}%)
                      </span>
                    </div>
                    <progress
                      className={`progress w-full ${STATUS_BAR_COLOR[s.status] ?? ""}`}
                      value={s.count}
                      max={totalStatusCount}
                    />
                  </div>
                );
              })}
              {(!stats || stats.ordersByStatus.length === 0) && (
                <p className="py-6 text-center text-sm text-base-content/50">
                  Belum ada data pesanan.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card card-border bg-base-100 shadow-sm lg:col-span-2">
          <div className="card-body p-6">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="card-title text-base">Pesanan Terbaru</h2>
              <Link
                href="/admin/orders"
                className="link link-primary text-xs font-semibold"
              >
                Kelola Semua &rarr;
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Customer</th>
                    <th>Tanggal</th>
                    <th>Item</th>
                    <th>Status</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recentOrders?.map((o) => (
                    <tr key={o.id} className="hover:bg-base-200/60">
                      <td className="font-mono text-xs font-semibold">#{o.id}</td>
                      <td className="font-medium">
                        {o.user?.fullname ?? o.user?.username ?? "-"}
                      </td>
                      <td className="text-xs text-base-content/60">
                        {formatDate(o.createdAt)}
                      </td>
                      <td>{o.items.length}</td>
                      <td>
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="text-right font-semibold">
                        {formatCurrency(o.totalAmount)}
                      </td>
                    </tr>
                  ))}
                  {(!stats || stats.recentOrders.length === 0) && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-base-content/50"
                      >
                        Belum ada pesanan masuk.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="card card-border bg-base-100 shadow-sm">
          <div className="card-body p-6">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="card-title text-base">Stok Menipis</h2>
              <Link
                href="/admin/products"
                className="link link-primary text-xs font-semibold"
              >
                Lihat Produk &rarr;
              </Link>
            </div>
            <div className="divide-y divide-base-200">
              {(stats?.lowStockProducts ?? []).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="h-9 w-9 shrink-0 rounded-box bg-base-200 object-contain p-1"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-box bg-base-200 text-base-content/30">
                        <Package className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-base-content/60">
                        {formatCurrency(p.price)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`badge badge-sm shrink-0 font-semibold ${
                      p.stock === 0 ? "badge-error" : "badge-warning badge-soft"
                    }`}
                  >
                    {p.stock === 0 ? "Habis" : `${p.stock} left`}
                  </span>
                </div>
              ))}
              {(!stats || stats.lowStockProducts.length === 0) && (
                <p className="py-8 text-center text-sm text-base-content/50">
                  Semua stok produk aman.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
