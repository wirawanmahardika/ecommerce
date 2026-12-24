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
  Users,
} from "lucide-react";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { StatsData } from "./_components/admin-stats.contract";
import AdminRevenueChart from "./_components/AdminRevenueChart";
import AdminRecentActivity from "./_components/AdminRecentActivity";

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

      <AdminRevenueChart stats={stats} />
      <AdminRecentActivity stats={stats} />
    </div>
  );
}
