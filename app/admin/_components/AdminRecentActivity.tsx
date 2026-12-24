"use client";

import Link from "next/link";
import { ArrowRight, Package } from "lucide-react";
import StatusBadge from "@/src/shared/ui/StatusBadge";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import type { StatsData } from "./admin-stats.contract";

interface AdminRecentActivityProps {
  stats: StatsData | null;
}

export default function AdminRecentActivity({
  stats,
}: AdminRecentActivityProps) {
  return (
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
                  <td className="font-mono text-xs font-extrabold">#{o.id}</td>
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
  );
}
