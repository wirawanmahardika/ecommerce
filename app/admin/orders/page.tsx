"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Trash2, X } from "lucide-react";
import { formatCurrency, formatDate } from "@/src/lib/utils";

interface OrderItem {
  id: number;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  product?: { name: string; imageUrl: string | null } | null;
}

interface OrderRow {
  id: number;
  status: string;
  totalAmount: number;
  shippingAddress: string;
  createdAt: string;
  user?: { username: string; fullname: string; email: string } | null;
  items: OrderItem[];
}

const STATUSES = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
];

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [detailOrder, setDetailOrder] = useState<OrderRow | null>(null);

  const loadOrders = useCallback(() => {
    fetch("/api/orders?scope=all")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setOrders(j.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const updateStatus = async (orderId: number, status: string) => {
    await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    loadOrders();
  };

  const deleteOrder = async (orderId: number) => {
    if (!confirm("Hapus pesanan ini?")) return;
    await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
    loadOrders();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kelola Pesanan</h1>
        <p className="mt-1 text-sm text-base-content/60">
          Pantau dan perbarui status pengiriman pesanan customer.
        </p>
      </div>

      <div className="card card-border overflow-x-auto bg-base-100 shadow-sm">
        <table className="table">
          <thead className="bg-base-200">
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Tanggal</th>
              <th>Total</th>
              <th>Status</th>
              <th className="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="hover:bg-base-200/50">
                <td className="font-mono text-xs font-bold">#{order.id}</td>
                <td>
                  <p className="font-medium">{order.user?.fullname ?? "-"}</p>
                  <p className="text-xs text-base-content/60">
                    @{order.user?.username}
                  </p>
                </td>
                <td className="text-xs text-base-content/60">
                  {formatDate(order.createdAt)}
                </td>
                <td className="font-semibold">
                  {formatCurrency(order.totalAmount)}
                </td>
                <td>
                  <select
                    value={order.status}
                    onChange={(e) => updateStatus(order.id, e.target.value)}
                    className="select select-bordered select-xs font-semibold capitalize"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailOrder(order)}
                      className="btn btn-outline btn-square btn-xs border-base-300"
                      title="Detail"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteOrder(order.id)}
                      className="btn btn-outline btn-error btn-square btn-xs"
                      title="Hapus"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-base-content/50"
                >
                  Belum ada data pesanan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {detailOrder && (
        <dialog open className="modal modal-open">
          <div className="modal-box max-w-lg">
            <div className="mb-4 flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">
                Detail Pesanan #{detailOrder.id}
              </h3>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="alert alert-soft mb-4 text-xs">
              <div>
                <p className="font-semibold">Alamat Pengiriman:</p>
                <p className="mt-0.5">{detailOrder.shippingAddress}</p>
              </div>
            </div>

            <div className="max-h-64 space-y-3 overflow-y-auto">
              {detailOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="card card-border flex-row items-center justify-between p-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={item.product?.imageUrl || "/img/shoes1.png"}
                      alt={item.product?.name ?? "Produk"}
                      className="h-12 w-12 rounded-lg bg-base-200 object-contain p-1"
                    />
                    <div>
                      <p className="text-sm font-semibold">
                        {item.product?.name ?? "Produk"}
                      </p>
                      <p className="text-xs text-base-content/60">
                        {item.quantity} x {formatCurrency(item.unitPrice)}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold">
                    {formatCurrency(item.totalPrice)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div
            className="modal-backdrop"
            onClick={() => setDetailOrder(null)}
          />
        </dialog>
      )}
    </div>
  );
}
