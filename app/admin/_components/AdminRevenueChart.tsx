"use client";

import { TrendingUp } from "lucide-react";
import StatusBadge from "@/src/shared/ui/StatusBadge";
import { formatCurrency } from "@/src/shared/lib/utils";
import { STATUS_BAR_FILL, type StatsData } from "./admin-stats.contract";

interface AdminRevenueChartProps {
  stats: StatsData | null;
}

export default function AdminRevenueChart({ stats }: AdminRevenueChartProps) {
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
        <h2 className="text-base font-extrabold">Distribusi Status Pesanan</h2>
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
  );
}
