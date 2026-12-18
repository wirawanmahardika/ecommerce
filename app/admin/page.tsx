"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Clock,
  DollarSign,
  Package,
  Plus,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import StatusBadge from "@/src/shared/ui/StatusBadge";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";

interface StatsData {
  customers: number;
  products: number;
  categories: number;
  brands: number;
  orders: number;
  grossRevenue?: number;
  refundedTotal?: number;
  refundedCount?: number;
  pendingReturnsCount?: number;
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

const STATUS_BAR_FILL: Record<string, string> = {
  pending: "bg-warning",
  processing: "bg-info",
  shipped: "bg-primary",
  delivered: "bg-accent",
  completed: "bg-success",
  cancelled: "bg-error",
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
      label: "Pendapatan Bersih",
      value: formatCurrency(stats?.revenue ?? 0),
      sub:
        (stats?.refundedTotal ?? 0) > 0
          ? `Refund: -${formatCurrency(stats?.refundedTotal ?? 0)} (${stats?.refundedCount ?? 0} kasus)`
          : `Rata-rata ${formatCurrency(stats?.avgOrderValue ?? 0)} / pesanan`,
      icon: DollarSign,
      color: "bg-success/12 text-success",
      href: "/admin/orders",
    },
    {
      label: "Total Pesanan",
      value: String(stats?.orders ?? 0),
      sub: `${stats?.pendingOrders ?? 0} menunggu tindak lanjut`,
      icon: ShoppingBag,
      color: "bg-primary/12 text-primary",
      href: "/admin/orders",
    },
    {
      label: "Katalog Produk",
      value: String(stats?.products ?? 0),
      sub: `${stats?.lowStockCount ?? 0} item stok menipis (<= 5)`,
      icon: Package,
      color: "bg-warning/15 text-warning",
      href: "/admin/products",
    },
    {
      label: "Pelanggan Terdaftar",
      value: String(stats?.customers ?? 0),
      sub: `${stats?.categories ?? 0} kategori • ${stats?.brands ?? 0} brand`,
      icon: Users,
      color: "bg-info/12 text-info",
      href: "/admin/customers",
    },
  ];

  const maxDailyRevenue = Math.max(
    ...(stats?.revenueByDay?.map((d) => d.revenue) ?? [0]),
    1
  );
  const weeklyRevenueTotal =
    stats?.revenueByDay?.reduce((sum, d) => sum + d.revenue, 0) ?? 0;
  const totalStatusCount = Math.max(
    stats?.ordersByStatus?.reduce((acc, s) => acc + s.count, 0) ?? 0,
    1
  );

  return (
    <div className="space-y-6">
      {/* Top Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-primary">
            Analitik Real-Time
          </span>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Ringkasan Performa Toko
          </h1>
          <p className="mt-1 text-sm text-base-content/60">
            Pantau pendapatan harian, antrean pesanan, dan ketersediaan stok
            katalog.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/orders"
            className="btn btn-outline btn-sm h-10 rounded-xl border-base-300 bg-base-100 px-4 font-semibold"
          >
            Kelola Pesanan
          </Link>
          <Link
            href="/admin/products"
            className="btn btn-primary btn-sm h-10 rounded-xl px-4 font-bold shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Tambah Produk
          </Link>
        </div>
      </div>

      {/* Actionable Operational Alerts */}
      {!loading &&
        ((stats?.pendingOrders ?? 0) > 0 ||
          (stats?.pendingReturnsCount ?? 0) > 0 ||
          (stats?.lowStockCount ?? 0) > 0) && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(stats?.pendingOrders ?? 0) > 0 && (
              <Link
                href="/admin/orders"
                className="group flex items-center justify-between gap-3 rounded-2xl border border-warning/35 bg-warning/10 px-4 py-3.5 text-sm transition hover:bg-warning/15"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/20 text-warning">
                    <Clock className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <span className="font-extrabold text-base-content">
                      {stats?.pendingOrders} pesanan menunggu konfirmasi
                    </span>
                    <p className="text-xs text-base-content/65">
                      Periksa bukti bayar dan proses pengiriman
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-warning transition group-hover:translate-x-1" />
              </Link>
            )}

            {(stats?.pendingReturnsCount ?? 0) > 0 && (
              <Link
                href="/admin/orders"
                className="group flex items-center justify-between gap-3 rounded-2xl border border-info/35 bg-info/10 px-4 py-3.5 text-sm transition hover:bg-info/15"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-info/20 text-info">
                    <RotateCcw className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <span className="font-extrabold text-base-content">
                      {stats?.pendingReturnsCount} pengajuan retur aktif
                    </span>
                    <p className="text-xs text-base-content/65">
                      Tinjau retur barang &amp; proses refund pembeli
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-info transition group-hover:translate-x-1" />
              </Link>
            )}

            {(stats?.lowStockCount ?? 0) > 0 && (
              <Link
                href="/admin/products"
                className="group flex items-center justify-between gap-3 rounded-2xl border border-error/35 bg-error/10 px-4 py-3.5 text-sm transition hover:bg-error/15"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-error/20 text-error">
                    <AlertTriangle className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <span className="font-extrabold text-base-content">
                      {stats?.lowStockCount} produk stok menipis (&le; 5 unit)
                    </span>
                    <p className="text-xs text-base-content/65">
                      Segera perbarui stok agar penjualan tidak terhenti
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-error transition group-hover:translate-x-1" />
              </Link>
            )}
          </div>
        )}

      {/* KPI Bento Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="group flex flex-col justify-between rounded-2xl border border-base-300/85 bg-base-100 p-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-base-content/55">
                  {c.label}
                </span>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-4">
                <div className="text-2xl font-extrabold tracking-tight text-base-content tabular-nums">
                  {loading ? (
                    <span className="skeleton inline-block h-8 w-28 rounded-lg" />
                  ) : (
                    c.value
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-base-content/60">
                  <span>{c.sub}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Charts & Status Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-base-300/85 bg-base-100 p-6 shadow-2xs lg:col-span-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <TrendingUp className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold">
                  Tren Pendapatan 7 Hari Terakhir
                </h2>
                <p className="text-xs text-base-content/55">
                  Akumulasi 7 hari:{" "}
                  <strong className="text-base-content tabular-nums">
                    {formatCurrency(weeklyRevenueTotal)}
                  </strong>
                </p>
              </div>
            </div>
            <span className="badge badge-soft badge-primary badge-sm font-bold">
              Harian
            </span>
          </div>

          <div className="flex h-52 items-end gap-2.5 rounded-2xl bg-base-200/50 px-4 pt-6 pb-3 sm:gap-4">
            {(stats?.revenueByDay ?? []).map((day) => {
              const heightPct = Math.max(
                Math.round((day.revenue / maxDailyRevenue) * 100),
                day.revenue > 0 ? 10 : 3
              );
              const label = day.date.slice(5);
              return (
                <div
                  key={day.date}
                  className="group flex flex-1 flex-col items-center gap-2"
                >
                  <div
                    className="tooltip tooltip-top flex h-36 w-full items-end justify-center"
                    data-tip={`${day.date}: ${formatCurrency(day.revenue)} (${day.orders} pesanan)`}
                  >
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-11 rounded-t-xl transition-all duration-300 ${
                        day.revenue > 0
                          ? "bg-linear-to-t from-primary to-accent shadow-xs group-hover:brightness-110"
                          : "bg-base-300"
                      }`}
                    />
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-base-content/60">
                    {label}
                  </span>
                </div>
              );
            })}
            {(!stats || stats.revenueByDay.length === 0) && (
              <div className="flex h-full w-full items-center justify-center text-sm text-base-content/50">
                Memuat grafik pendapatan...
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-base-300/85 bg-base-100 p-6 shadow-2xs lg:col-span-4">
          <h2 className="text-base font-extrabold">
            Distribusi Status Pesanan
          </h2>
          <p className="mt-0.5 text-xs text-base-content/55">
            Komposisi status dari seluruh transaksi
          </p>

          <div className="mt-5 space-y-3.5">
            {(stats?.ordersByStatus ?? []).map((s) => {
              const pct = Math.round((s.count / totalStatusCount) * 100);
              return (
                <div key={s.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <StatusBadge status={s.status} />
                    <span className="font-bold text-base-content/80 tabular-nums">
                      {s.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-base-200">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full transition-all ${
                        STATUS_BAR_FILL[s.status] ?? "bg-neutral"
                      }`}
                    />
                  </div>
                </div>
              );
            })}
            {(!stats || stats.ordersByStatus.length === 0) && (
              <p className="py-10 text-center text-sm text-base-content/50">
                Belum ada data pesanan.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders Table & Low Stock Inventory */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-base-300/85 bg-base-100 shadow-2xs lg:col-span-8">
          <div className="flex items-center justify-between border-b border-base-200 px-6 py-4">
            <div>
              <h2 className="text-base font-extrabold">Pesanan Terbaru</h2>
              <p className="text-xs text-base-content/55">
                Transaksi terakhir yang masuk ke sistem
              </p>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
            >
              Kelola Semua
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr className="bg-base-200/50 text-xs uppercase tracking-wider text-base-content/55">
                  <th>Order</th>
                  <th>Pelanggan</th>
                  <th>Waktu</th>
                  <th>Item</th>
                  <th>Status</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {stats?.recentOrders?.map((o) => (
                  <tr
                    key={o.id}
                    className="transition-colors hover:bg-base-200/50"
                  >
                    <td className="font-mono text-xs font-extrabold">
                      #{o.id}
                    </td>
                    <td className="font-semibold">
                      {o.user?.fullname ?? o.user?.username ?? "-"}
                    </td>
                    <td className="text-xs text-base-content/60">
                      {formatDate(o.createdAt)}
                    </td>
                    <td className="text-xs font-semibold tabular-nums">
                      {o.items.length} item
                    </td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="text-right font-extrabold tabular-nums">
                      {formatCurrency(o.totalAmount)}
                    </td>
                  </tr>
                ))}
                {(!stats || stats.recentOrders.length === 0) && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-sm text-base-content/50"
                    >
                      Belum ada pesanan masuk.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-base-300/85 bg-base-100 shadow-2xs lg:col-span-4">
          <div className="flex items-center justify-between border-b border-base-200 px-6 py-4">
            <div>
              <h2 className="text-base font-extrabold">Pantauan Stok Menipis</h2>
              <p className="text-xs text-base-content/55">
                Produk dengan stok &le; 5 unit
              </p>
            </div>
            <Link
              href="/admin/products"
              className="text-xs font-bold text-primary hover:underline"
            >
              Restock &rarr;
            </Link>
          </div>

          <div className="divide-y divide-base-200 px-6">
            {(stats?.lowStockProducts ?? []).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="h-10 w-10 shrink-0 rounded-xl border border-base-200 bg-base-200/70 object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-base-200 text-base-content/30">
                      <Package className="h-4.5 w-4.5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{p.name}</p>
                    <p className="text-xs font-medium text-base-content/55 tabular-nums">
                      {formatCurrency(p.price)}
                    </p>
                  </div>
                </div>
                <span
                  className={`badge badge-sm shrink-0 font-bold tabular-nums ${
                    p.stock === 0 ? "badge-error" : "badge-soft badge-warning"
                  }`}
                >
                  {p.stock === 0 ? "Habis" : `Sisa ${p.stock}`}
                </span>
              </div>
            ))}
            {(!stats || stats.lowStockProducts.length === 0) && (
              <p className="py-10 text-center text-sm text-base-content/50">
                Seluruh stok produk berada di batas aman.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
