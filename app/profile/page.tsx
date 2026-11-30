"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Package, PlusCircle, User, Wallet } from "lucide-react";
import Navbar from "@/src/components/store/Navbar";
import Footer from "@/src/components/store/Footer";
import { formatCurrency, formatDate } from "@/src/lib/utils";

interface UserProfile {
  id: string;
  fullname: string;
  username: string;
  email: string;
  role: string;
  balance: number;
}

interface OrderRow {
  id: number;
  status: string;
  totalAmount: number;
  shippingAddress: string;
  createdAt: string;
  items: Array<{
    id: number;
    quantity: number;
    totalPrice: number;
    product?: { name: string; imageUrl: string | null } | null;
  }>;
}

export default function ProfilePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [topupAmount, setTopupAmount] = useState("500000");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meJson = await meRes.json();
      if (!meJson.data) {
        router.push("/login");
        return;
      }
      setUser(meJson.data);

      const ordRes = await fetch("/api/orders");
      if (ordRes.ok) {
        const ordJson = await ordRes.json();
        setOrders(ordJson.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleTopup = async () => {
    setMsg(null);
    const res = await fetch("/api/wallet/topup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: parseInt(topupAmount, 10) }),
    });
    const json = await res.json();
    if (res.ok) {
      setMsg("Saldo wallet berhasil ditambahkan!");
      loadProfile();
    } else {
      setMsg(json.message ?? "Gagal top up");
    }
  };

  const handleConfirmDelivered = async (orderId: number) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "completed" }),
    });
    if (res.ok) {
      loadProfile();
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      pending: "badge-warning",
      processing: "badge-info",
      shipped: "badge-secondary",
      delivered: "badge-primary",
      completed: "badge-success",
      cancelled: "badge-error",
    };
    return (
      <span
        className={`badge badge-soft badge-sm font-semibold capitalize ${
          map[status] ?? "badge-ghost"
        }`}
      >
        {status}
      </span>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        {loading || !user ? (
          <div className="skeleton h-64 w-full rounded-box" />
        ) : (
          <div className="space-y-8">
            {/* Profile & Wallet Cards */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="card card-border bg-base-100 shadow-sm md:col-span-2">
                <div className="card-body flex-row items-center gap-4 p-6">
                  <div className="avatar avatar-placeholder">
                    <div className="w-16 rounded-box bg-primary/10 text-primary">
                      <User className="h-8 w-8" />
                    </div>
                  </div>
                  <div>
                    <h1 className="text-xl font-bold">{user.fullname}</h1>
                    <p className="text-sm text-base-content/60">
                      @{user.username}
                    </p>
                    <p className="text-sm text-base-content/60">{user.email}</p>
                  </div>
                </div>
              </div>

              <div className="card bg-linear-to-br from-neutral to-teal-900 text-neutral-content shadow-sm">
                <div className="card-body justify-between p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium uppercase tracking-wider text-teal-200">
                      TokoSedia Wallet
                    </span>
                    <Wallet className="h-5 w-5 text-teal-300" />
                  </div>
                  <p className="my-2 text-2xl font-extrabold">
                    {formatCurrency(user.balance ?? 0)}
                  </p>
                  <div className="join w-full">
                    <input
                      type="number"
                      value={topupAmount}
                      onChange={(e) => setTopupAmount(e.target.value)}
                      className="input input-sm join-item w-full border-white/20 bg-white/10 text-xs text-white placeholder:text-white/50"
                    />
                    <button
                      type="button"
                      onClick={handleTopup}
                      className="btn btn-primary btn-sm join-item shrink-0"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Top Up
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {msg && (
              <div className="alert alert-success alert-soft text-sm font-medium">
                <span>{msg}</span>
              </div>
            )}

            {/* Order History */}
            <div className="card card-border bg-base-100 shadow-sm">
              <div className="card-body p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Package className="h-5 w-5 text-primary" />
                  <h2 className="card-title text-lg">
                    Riwayat Pesanan ({orders.length})
                  </h2>
                </div>

                {orders.length === 0 ? (
                  <p className="py-8 text-center text-sm text-base-content/60">
                    Belum ada transaksi pesanan.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => (
                      <div
                        key={order.id}
                        className="card card-border bg-base-100 p-4"
                      >
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-base-200 pb-3">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xs font-bold">
                              Order #{order.id}
                            </span>
                            {statusBadge(order.status)}
                          </div>
                          <span className="text-xs text-base-content/60">
                            {formatDate(order.createdAt)}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {order.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between text-sm"
                            >
                              <span className="text-base-content/80">
                                {item.product?.name ?? "Produk"} x{item.quantity}
                              </span>
                              <span className="font-medium">
                                {formatCurrency(item.totalPrice)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-base-200 pt-3">
                          <p className="text-xs text-base-content/60">
                            Alamat: {order.shippingAddress}
                          </p>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-bold">
                              Total: {formatCurrency(order.totalAmount)}
                            </span>
                            {order.status === "delivered" && (
                              <button
                                type="button"
                                onClick={() => handleConfirmDelivered(order.id)}
                                className="btn btn-success btn-xs gap-1"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Pesanan Diterima
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
