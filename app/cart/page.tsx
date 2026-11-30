"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Navbar from "@/src/components/store/Navbar";
import Footer from "@/src/components/store/Footer";
import { formatCurrency } from "@/src/lib/utils";

interface CartItemRow {
  id: number;
  productId: number;
  quantity: number;
  name: string;
  price: number;
  stock: number;
  imageUrl: string | null;
}

export default function CartPage() {
  const [items, setItems] = useState<CartItemRow[]>([]);
  const [balance, setBalance] = useState<number>(0);
  const [shippingAddress, setShippingAddress] = useState("");
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const router = useRouter();

  const loadCart = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, cartRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/cart"),
      ]);
      const meJson = await meRes.json();
      if (!meJson.data) {
        router.push("/login");
        return;
      }
      setBalance(meJson.data.balance ?? 0);

      if (cartRes.ok) {
        const cartJson = await cartRes.json();
        setItems(cartJson.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const updateQty = async (productId: number, quantity: number) => {
    setErrorMsg(null);
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, quantity }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.message);
      return;
    }
    loadCart();
  };

  const removeItem = async (productId: number) => {
    await fetch(`/api/cart?productId=${productId}`, { method: "DELETE" });
    loadCart();
  };

  const handleCheckout = async () => {
    setErrorMsg(null);
    if (shippingAddress.trim().length < 5) {
      setErrorMsg("Masukkan alamat pengiriman minimal 5 karakter");
      return;
    }
    setCheckingOut(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shippingAddress }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message ?? "Checkout gagal");
        return;
      }
      router.push("/profile");
    } finally {
      setCheckingOut(false);
    }
  };

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shippingFee = items.length > 0 ? 15000 : 0;
  const total = subtotal + shippingFee;
  const cartCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar cartCountOverride={cartCount} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="mb-8 text-2xl font-bold sm:text-3xl">
          Keranjang Belanja
        </h1>

        {loading ? (
          <div className="skeleton h-64 w-full rounded-box" />
        ) : items.length === 0 ? (
          <div className="card card-border border-dashed bg-base-100 py-16 text-center">
            <div className="card-body items-center">
              <ShoppingBag className="mb-2 h-12 w-12 text-base-content/30" />
              <p className="text-lg font-semibold">
                Keranjang Anda masih kosong
              </p>
              <p className="text-sm text-base-content/60">
                Yuk temukan produk fashion favoritmu di katalog!
              </p>
              <Link href="/toko" className="btn btn-primary mt-4">
                Belanja Sekarang
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="card card-border bg-base-100 shadow-sm"
                >
                  <div className="card-body flex-row items-center gap-4 p-4 sm:p-5">
                    <img
                      src={item.imageUrl || "/img/shoes1.png"}
                      alt={item.name}
                      className="h-20 w-20 rounded-box bg-base-200 object-contain p-2 sm:h-24 sm:w-24"
                    />
                    <div className="flex flex-1 flex-col gap-1">
                      <h3 className="font-semibold">{item.name}</h3>
                      <p className="text-sm font-bold text-primary">
                        {formatCurrency(item.price)}
                      </p>
                      <p className="text-xs text-base-content/60">
                        Stok tersedia: {item.stock}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-3">
                      <div className="join border border-base-300">
                        <button
                          type="button"
                          onClick={() =>
                            updateQty(item.productId, item.quantity - 1)
                          }
                          className="btn btn-ghost btn-xs join-item px-2.5"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="join-item flex w-8 items-center justify-center text-sm font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQty(item.productId, item.quantity + 1)
                          }
                          className="btn btn-ghost btn-xs join-item px-2.5"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        className="btn btn-ghost btn-xs text-error"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="card card-border h-fit bg-base-100 shadow-sm">
              <div className="card-body space-y-4 p-6">
                <h2 className="card-title text-lg">Ringkasan Pesanan</h2>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-base-content/70">
                    <span>Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-base-content/70">
                    <span>Ongkos Kirim</span>
                    <span>{formatCurrency(shippingFee)}</span>
                  </div>
                  <div className="divider my-1" />
                  <div className="flex justify-between text-base font-bold">
                    <span>Total</span>
                    <span>{formatCurrency(total)}</span>
                  </div>
                </div>

                <div className="alert alert-soft text-xs">
                  <span>
                    Saldo Wallet Anda:{" "}
                    <strong
                      className={
                        balance < total ? "text-error" : "text-primary"
                      }
                    >
                      {formatCurrency(balance)}
                    </strong>
                  </span>
                </div>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs uppercase tracking-wider">
                    Alamat Pengiriman
                  </legend>
                  <textarea
                    rows={3}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Jl. Merdeka No. 10, Jakarta..."
                    className="textarea textarea-bordered w-full"
                  />
                </fieldset>

                {errorMsg && (
                  <div className="alert alert-error alert-soft text-xs font-medium">
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={checkingOut}
                  onClick={handleCheckout}
                  className="btn btn-primary btn-block"
                >
                  {checkingOut ? (
                    <>
                      <span className="loading loading-spinner loading-xs" />
                      Memproses Checkout...
                    </>
                  ) : (
                    "Bayar dengan Wallet"
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
