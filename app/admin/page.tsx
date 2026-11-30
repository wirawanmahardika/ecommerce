"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DollarSign, Package, ShoppingBag, Users } from "lucide-react";
import { formatCurrency, formatDate } from "@/src/lib/utils";

interface StatsData {
  customers: number;
  products: number;
  categories: number;
  brands: number;
  orders: number;
  revenue: number;
  recentOrders: Array<{
    id: number;
    status: string;
    totalAmount: number;
    createdAt: string;
    user?: { username: string; fullname: string } | null;
    items: Array<{ id: number }>;
  }>;
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<StatsData | null>(null);

  useEffect(() => {
    fetch("/api/admin/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setStats(j.data);
      })
      .catch(() => {});
  }, []);

  const cards = [
    {
      label: "Total Pendapatan",
      value: formatCurrency(stats?.revenue ?? 0),
      icon: DollarSign,
      color: "bg-success/10 text-success",
    },
    {
      label: "Total Pesanan",
      value: String(stats?.orders ?? 0),
      icon: ShoppingBag,
      color: "bg-primary/10 text-primary",
    },
    {
      label: "Total Produk",
      value: String(stats?.products ?? 0),
      icon: Package,
      color: "bg-warning/15 text-warning",
    },
    {
      label: "Total Customer",
      value: String(stats?.customers ?? 0),
      icon: Users,
      color: "bg-info/10 text-info",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard Overview</h1>
        <p className="mt-1 text-sm text-base-content/60">
          Ringkasan performa toko dan aktivitas pesanan terbaru.
        </p>
      </div>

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
                <div className="stat-value text-2xl font-bold">{c.value}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card card-border bg-base-100 shadow-sm">
        <div className="card-body p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="card-title text-lg">Pesanan Terbaru</h2>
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
                      <span className="badge badge-soft badge-sm font-semibold capitalize">
                        {o.status}
                      </span>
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
    </div>
  );
}
