"use client";

import Link from "next/link";
import { Archive, Eye, Printer, RotateCcw, ShieldCheck } from "lucide-react";
import PaginationBar, {
  type PaginationMeta,
} from "@/src/shared/ui/PaginationBar";
import StatusBadge from "@/src/shared/ui/StatusBadge";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import { ALLOWED_TRANSITIONS, type OrderRow } from "./admin-orders.contract";
import OrderPaymentBadge from "./OrderPaymentBadge";

interface OrdersTableProps {
  orders: OrderRow[];
  loading: boolean;
  submitting: boolean;
  meta: PaginationMeta | null;
  onPageChange: (page: number) => void;
  onStatusChange: (order: OrderRow, nextStatus: string) => void;
  onOpenDetail: (order: OrderRow) => void;
  onArchive: (order: OrderRow) => void;
}

export default function OrdersTable({
  orders,
  loading,
  submitting,
  meta,
  onPageChange,
  onStatusChange,
  onOpenDetail,
  onArchive,
}: OrdersTableProps) {
  return (
    <div className="card card-border bg-base-100 shadow-sm">
      <div className="overflow-x-auto">
        <table className="table">
          <thead className="bg-base-200">
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Pembayaran</th>
              <th>Tanggal</th>
              <th>Total</th>
              <th>Status</th>
              <th>Ubah Status</th>
              <th className="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const nextOptions = ALLOWED_TRANSITIONS[order.status] ?? [];
              const needsPaymentValidation =
                order.status === "pending" &&
                (order.paymentMethod === "transfer" ||
                  order.paymentMethod === "qris") &&
                order.paymentStatus !== "paid";
              return (
                <tr key={order.id} className="hover:bg-base-200/50">
                  <td className="font-mono text-xs font-bold">#{order.id}</td>
                  <td>
                    <p className="font-medium">{order.user?.fullname ?? "-"}</p>
                    <p className="text-xs text-base-content/60">
                      @{order.user?.username ?? "-"}
                    </p>
                  </td>
                  <td>
                    <OrderPaymentBadge order={order} />
                  </td>
                  <td className="text-xs text-base-content/60">
                    {formatDate(order.createdAt)}
                  </td>
                  <td className="font-semibold">
                    {formatCurrency(order.totalAmount)}
                  </td>
                  <td>
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge status={order.status} />
                      {order.returnRequest && (
                        <span
                          className={`badge badge-soft badge-xs gap-1 font-semibold ${
                            order.returnRequest.status === "refunded"
                              ? "badge-success"
                              : order.returnRequest.status === "approved"
                                ? "badge-info"
                                : order.returnRequest.status === "rejected"
                                  ? "badge-error"
                                  : "badge-warning"
                          }`}
                        >
                          <RotateCcw className="h-2.5 w-2.5" />
                          Retur:{" "}
                          {order.returnRequest.status === "requested"
                            ? "Menunggu"
                            : order.returnRequest.status === "approved"
                              ? "Disetujui"
                              : order.returnRequest.status === "refunded"
                                ? "Refund"
                                : "Ditolak"}
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    {nextOptions.length > 0 ? (
                      <select
                        value=""
                        disabled={submitting}
                        onChange={(e) => {
                          if (e.target.value) {
                            onStatusChange(order, e.target.value);
                          }
                        }}
                        className="select select-bordered select-xs font-medium capitalize"
                      >
                        <option value="" disabled>
                          Pilih aksi...
                        </option>
                        {nextOptions.map((s) => {
                          const blockedByPayment =
                            s === "processing" && needsPaymentValidation;
                          return (
                            <option
                              key={s}
                              value={s}
                              disabled={blockedByPayment}
                            >
                              &rarr; {s}
                              {blockedByPayment
                                ? " (Validasi bayar dulu)"
                                : ""}
                            </option>
                          );
                        })}
                      </select>
                    ) : (
                      <span className="text-xs text-base-content/40">
                        Final
                      </span>
                    )}
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {order.status === "pending" &&
                        order.paymentStatus === "waiting_verification" && (
                          <button
                            type="button"
                            onClick={() => onOpenDetail(order)}
                            className="btn btn-info btn-xs gap-1"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Validasi
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => onOpenDetail(order)}
                        className="btn btn-outline btn-xs gap-1 border-base-300"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Detail
                      </button>
                      <Link
                        href={`/admin/orders/${order.id}/label`}
                        target="_blank"
                        title="Cetak Label Pengiriman"
                        className="btn btn-outline btn-square btn-xs border-base-300"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </Link>
                      {(order.status === "completed" ||
                        order.status === "cancelled") && (
                        <button
                          type="button"
                          onClick={() => onArchive(order)}
                          className="btn btn-outline btn-square btn-xs border-base-300"
                          title={
                            order.isArchived
                              ? "Pulihkan dari arsip"
                              : "Arsipkan pesanan"
                          }
                          aria-label={`Arsipkan pesanan #${order.id}`}
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {!loading && orders.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="py-10 text-center text-base-content/50"
                >
                  Tidak ada pesanan ditemukan.
                </td>
              </tr>
            )}
            {loading && (
              <tr>
                <td colSpan={8} className="py-10 text-center">
                  <span className="loading loading-spinner loading-md text-primary" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <PaginationBar meta={meta} onPageChange={onPageChange} />
    </div>
  );
}
