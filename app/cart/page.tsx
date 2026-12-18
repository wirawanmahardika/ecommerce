"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Building2,
  CreditCard,
  ExternalLink,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  TicketPercent,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { formatCurrency } from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import { formatAddressDisplay } from "@/src/modules/addresses/client";

interface CartItemRow {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
  name: string;
  slug: string;
  variantName: string | null;
  variantSku: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
}

interface SavedAddress {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  province: string;
  city: string;
  district: string;
  postalCode: string;
  mapsUrl?: string | null;
  isDefault: boolean;
}

interface AppliedVoucher {
  id: number;
  code: string;
  description: string | null;
  discountAmount: number;
}

type PaymentMethod = "cod" | "transfer" | "qris";

export default function CartPage() {
  const { settings } = useStoreSettings();
  const [items, setItems] = useState<CartItemRow[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | "manual">(
    "manual"
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [paymentProofUrl, setPaymentProofUrl] = useState<string>("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [shippingAddress, setShippingAddress] = useState("");
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<AppliedVoucher | null>(
    null
  );
  const [applyingVoucher, setApplyingVoucher] = useState(false);
  const [voucherMsg, setVoucherMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const router = useRouter();

  const loadCart = useCallback(() => {
    Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/cart"),
      fetch("/api/addresses"),
    ])
      .then(async ([meRes, cartRes, addrRes]) => {
        const meJson = await meRes.json();
        if (!meJson.data) {
          router.push("/login");
          return;
        }

        if (cartRes.ok) {
          const cartJson = await cartRes.json();
          setItems(cartJson.data ?? []);
        }

        if (addrRes.ok) {
          const addrJson = await addrRes.json();
          const addrList = (addrJson.data ?? []) as SavedAddress[];
          setAddresses(addrList);
          setSelectedAddressId((prev) => {
            if (prev !== "manual" && addrList.some((a) => a.id === prev)) {
              return prev;
            }
            const defaultAddr = addrList.find((a) => a.isDefault) ?? addrList[0];
            return defaultAddr ? defaultAddr.id : "manual";
          });
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, [router]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const discountAmount = appliedVoucher
    ? Math.min(appliedVoucher.discountAmount, subtotal)
    : 0;
  const shippingFee = items.length > 0 ? settings.shippingFee : 0;
  const total = Math.max(0, subtotal - discountAmount) + shippingFee;
  const cartCount = items.reduce((sum, i) => sum + i.quantity, 0);

  const updateQty = async (cartItemId: number, quantity: number) => {
    setErrorMsg(null);
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cartItemId, quantity }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.message);
      return;
    }
    setAppliedVoucher(null);
    setVoucherMsg(null);
    loadCart();
  };

  const removeItem = async (cartItemId: number) => {
    await fetch(`/api/cart?cartItemId=${cartItemId}`, { method: "DELETE" });
    setAppliedVoucher(null);
    setVoucherMsg(null);
    loadCart();
  };

  const handleApplyVoucher = async () => {
    setVoucherMsg(null);
    setErrorMsg(null);
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setVoucherMsg("Masukkan kode voucher terlebih dahulu");
      return;
    }

    setApplyingVoucher(true);
    try {
      const res = await fetch("/api/vouchers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAppliedVoucher(null);
        setVoucherMsg(json.message ?? "Voucher tidak valid");
        return;
      }
      setAppliedVoucher(json.data);
      setVoucherInput(json.data.code);
    } finally {
      setApplyingVoucher(false);
    }
  };

  const handleUploadProof = async (file: File) => {
    setErrorMsg(null);
    setUploadingProof(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "payments");
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message ?? "Gagal mengunggah bukti pembayaran");
        return;
      }
      setPaymentProofUrl(json.data.url);
    } catch {
      setErrorMsg("Gagal mengunggah bukti pembayaran");
    } finally {
      setUploadingProof(false);
    }
  };

  const handleCheckout = async () => {
    setErrorMsg(null);
    const usingSaved = selectedAddressId !== "manual";
    if (!usingSaved && shippingAddress.trim().length < 5) {
      setErrorMsg("Masukkan alamat pengiriman minimal 5 karakter");
      return;
    }

    setCheckingOut(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: usingSaved ? selectedAddressId : null,
          shippingAddress: usingSaved ? undefined : shippingAddress.trim(),
          voucherCode: appliedVoucher ? appliedVoucher.code : null,
          paymentMethod,
          paymentProofUrl:
            paymentMethod === "cod" ? null : paymentProofUrl || null,
        }),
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
                    <Link href={`/toko/${item.slug || item.productId}`}>
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-20 w-20 rounded-box bg-base-200 object-contain p-2 sm:h-24 sm:w-24"
                        />
                      ) : (
                        <div className="flex h-20 w-20 items-center justify-center rounded-box bg-base-200 text-base-content/30 sm:h-24 sm:w-24">
                          <ShoppingBag className="h-8 w-8" />
                        </div>
                      )}
                    </Link>
                    <div className="flex flex-1 flex-col gap-1">
                      <Link
                        href={`/toko/${item.slug || item.productId}`}
                        className="font-semibold transition-colors hover:text-primary"
                      >
                        {item.name}
                      </Link>
                      {item.variantName && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="badge badge-soft badge-primary badge-xs font-medium">
                            {item.variantName}
                          </span>
                          {item.variantSku && (
                            <span className="font-mono text-[11px] text-base-content/50">
                              SKU: {item.variantSku}
                            </span>
                          )}
                        </div>
                      )}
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
                          onClick={() => updateQty(item.id, item.quantity - 1)}
                          className="btn btn-ghost btn-xs join-item px-2.5"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="join-item flex w-8 items-center justify-center text-sm font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, item.quantity + 1)}
                          className="btn btn-ghost btn-xs join-item px-2.5"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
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

                {/* Voucher Input */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-base-content/70">
                    <TicketPercent className="h-3.5 w-3.5 text-primary" />
                    Kode Voucher
                  </div>
                  {appliedVoucher ? (
                    <div className="flex items-center justify-between rounded-box border border-success/40 bg-success/10 px-3 py-2 text-xs">
                      <div>
                        <span className="font-mono font-bold text-success">
                          {appliedVoucher.code}
                        </span>
                        <p className="text-base-content/70">
                          Hemat {formatCurrency(discountAmount)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedVoucher(null);
                          setVoucherInput("");
                          setVoucherMsg(null);
                        }}
                        className="btn btn-ghost btn-xs btn-square"
                        aria-label="Hapus voucher"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="join w-full">
                      <input
                        type="text"
                        value={voucherInput}
                        onChange={(e) =>
                          setVoucherInput(e.target.value.toUpperCase())
                        }
                        placeholder="Masukkan kode promo"
                        className="input input-bordered input-sm join-item w-full font-mono uppercase"
                      />
                      <button
                        type="button"
                        disabled={applyingVoucher}
                        onClick={handleApplyVoucher}
                        className="btn btn-neutral btn-sm join-item shrink-0"
                      >
                        {applyingVoucher ? "..." : "Terapkan"}
                      </button>
                    </div>
                  )}
                  {voucherMsg && (
                    <p className="text-xs text-error">{voucherMsg}</p>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-base-content/70">
                    <span>Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between font-medium text-success">
                      <span>Diskon ({appliedVoucher?.code})</span>
                      <span>-{formatCurrency(discountAmount)}</span>
                    </div>
                  )}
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

                {/* Payment Method Picker */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-base-content/70">
                    <CreditCard className="h-3.5 w-3.5 text-primary" />
                    Metode Pembayaran
                  </div>

                  <div className="space-y-2">
                    <label
                      className={`flex cursor-pointer items-start gap-2.5 rounded-box border p-3 text-xs transition ${
                        paymentMethod === "cod"
                          ? "border-primary bg-primary/5"
                          : "border-base-300 hover:border-primary/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        checked={paymentMethod === "cod"}
                        onChange={() => setPaymentMethod("cod")}
                        className="radio radio-primary radio-xs mt-0.5"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 font-bold">
                          <Banknote className="h-3.5 w-3.5 text-success" />
                          COD (Bayar di Tempat)
                        </div>
                        <p className="mt-0.5 text-base-content/60">
                          Bayar tunai langsung ke kurir saat paket tiba.
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex cursor-pointer items-start gap-2.5 rounded-box border p-3 text-xs transition ${
                        paymentMethod === "transfer"
                          ? "border-primary bg-primary/5"
                          : "border-base-300 hover:border-primary/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        checked={paymentMethod === "transfer"}
                        onChange={() => setPaymentMethod("transfer")}
                        className="radio radio-primary radio-xs mt-0.5"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 font-bold">
                          <Building2 className="h-3.5 w-3.5 text-info" />
                          Transfer Bank
                        </div>
                        <p className="mt-0.5 text-base-content/60">
                          Transfer ke rekening toko &amp; unggah bukti bayar
                          untuk validasi admin.
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex cursor-pointer items-start gap-2.5 rounded-box border p-3 text-xs transition ${
                        paymentMethod === "qris"
                          ? "border-primary bg-primary/5"
                          : "border-base-300 hover:border-primary/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        checked={paymentMethod === "qris"}
                        onChange={() => setPaymentMethod("qris")}
                        className="radio radio-primary radio-xs mt-0.5"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 font-bold">
                          <QrCode className="h-3.5 w-3.5 text-secondary" />
                          QRIS
                        </div>
                        <p className="mt-0.5 text-base-content/60">
                          Bayar via e-wallet / m-banking &amp; unggah bukti
                          transaksi.
                        </p>
                      </div>
                    </label>
                  </div>

                  {paymentMethod === "transfer" && (
                    <div className="rounded-box border border-info/30 bg-info/10 p-3 text-xs space-y-1">
                      <p className="font-bold text-info">
                        Instruksi Transfer Bank
                      </p>
                      {settings.bankAccounts.length > 0 ? (
                        settings.bankAccounts.map((acc, idx) => (
                          <p key={idx}>
                            {acc.bankName}:{" "}
                            <strong className="font-mono">
                              {acc.accountNumber}
                            </strong>{" "}
                            a.n. {acc.accountHolder}
                          </p>
                        ))
                      ) : (
                        <p className="text-base-content/70">
                          Hubungi admin untuk informasi rekening tujuan.
                        </p>
                      )}
                      <p className="text-base-content/70">
                        Total transfer:{" "}
                        <strong>{formatCurrency(total)}</strong>
                      </p>
                    </div>
                  )}

                  {paymentMethod === "qris" && (
                    <div className="rounded-box border border-secondary/30 bg-secondary/10 p-3 text-xs space-y-2">
                      <p className="font-bold text-secondary">
                        Instruksi Pembayaran QRIS
                      </p>
                      <p>
                        Merchant:{" "}
                        <strong>
                          {settings.qrisMerchantName || settings.storeName}
                        </strong>
                        {settings.qrisNmid ? ` (NMID: ${settings.qrisNmid})` : ""}
                      </p>
                      {settings.qrisImageUrl && (
                        <div className="flex justify-center py-1">
                          <img
                            src={settings.qrisImageUrl}
                            alt="Barcode QRIS"
                            className="h-44 w-44 rounded-box border border-base-300 bg-white object-contain p-2 shadow-xs"
                          />
                        </div>
                      )}
                      <p className="text-base-content/70">
                        Scan QRIS melalui aplikasi m-banking / e-wallet sebesar{" "}
                        <strong>{formatCurrency(total)}</strong>, lalu unggah
                        bukti bayar di bawah.
                      </p>
                    </div>
                  )}

                  {(paymentMethod === "transfer" ||
                    paymentMethod === "qris") && (
                    <div className="space-y-2 rounded-box border border-dashed border-base-300 bg-base-200/50 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">
                          Upload Bukti Pembayaran
                        </span>
                        <span className="text-[11px] text-base-content/50">
                          Bisa sekarang atau nanti di Profil
                        </span>
                      </div>

                      {paymentProofUrl ? (
                        <div className="flex items-center gap-3 rounded-box bg-base-100 p-2 border border-base-300">
                          <img
                            src={paymentProofUrl}
                            alt="Bukti pembayaran"
                            className="h-14 w-14 rounded-box object-cover"
                          />
                          <div className="flex-1 text-xs">
                            <p className="font-semibold text-success">
                              Bukti berhasil diunggah
                            </p>
                            <a
                              href={paymentProofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="link link-primary text-[11px]"
                            >
                              Lihat gambar
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPaymentProofUrl("")}
                            className="btn btn-ghost btn-xs btn-square text-error"
                            aria-label="Hapus bukti"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <label className="btn btn-outline btn-xs btn-block gap-1.5 border-base-300">
                          <Upload className="h-3.5 w-3.5" />
                          {uploadingProof
                            ? "Mengunggah..."
                            : "Pilih Gambar Bukti Bayar"}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingProof}
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadProof(file);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </div>
                  )}
                </div>

                {/* Shipping Address Picker */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-base-content/70">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      Alamat Pengiriman
                    </span>
                    <Link
                      href="/profile"
                      className="link link-primary text-xs font-medium"
                    >
                      Kelola Alamat
                    </Link>
                  </div>

                  {addresses.length > 0 && (
                    <div className="space-y-2">
                      {addresses.map((addr) => (
                        <label
                          key={addr.id}
                          className={`flex cursor-pointer items-start gap-2.5 rounded-box border p-3 text-xs transition ${
                            selectedAddressId === addr.id
                              ? "border-primary bg-primary/5"
                              : "border-base-300 hover:border-primary/40"
                          }`}
                        >
                          <input
                            type="radio"
                            name="shipping_address_choice"
                            checked={selectedAddressId === addr.id}
                            onChange={() => setSelectedAddressId(addr.id)}
                            className="radio radio-primary radio-xs mt-0.5"
                          />
                          <div className="flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold">{addr.label}</span>
                              {addr.isDefault && (
                                <span className="badge badge-soft badge-primary badge-xs">
                                  Utama
                                </span>
                              )}
                            </div>
                            <p className="font-medium">
                              {addr.recipientName} ({addr.phone})
                            </p>
                            <p className="text-base-content/70">
                              {formatAddressDisplay(addr)}
                            </p>
                            {addr.mapsUrl && (
                              <a
                                href={addr.mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 pt-0.5 text-primary hover:underline"
                              >
                                <MapPin className="h-3 w-3" />
                                Lihat di Google Maps
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </label>
                      ))}

                      <label
                        className={`flex cursor-pointer items-center gap-2.5 rounded-box border p-2.5 text-xs transition ${
                          selectedAddressId === "manual"
                            ? "border-primary bg-primary/5"
                            : "border-base-300 hover:border-primary/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="shipping_address_choice"
                          checked={selectedAddressId === "manual"}
                          onChange={() => setSelectedAddressId("manual")}
                          className="radio radio-primary radio-xs"
                        />
                        <span className="font-medium">
                          Tulis alamat pengiriman lain
                        </span>
                      </label>
                    </div>
                  )}

                  {selectedAddressId === "manual" && (
                    <textarea
                      rows={3}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Jl. Merdeka No. 10, Jakarta..."
                      className="textarea textarea-bordered w-full text-sm"
                    />
                  )}
                </div>

                {errorMsg && (
                  <div className="alert alert-error alert-soft text-xs font-medium">
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={checkingOut || uploadingProof}
                  onClick={handleCheckout}
                  className="btn btn-primary btn-block"
                >
                  {checkingOut ? (
                    <>
                      <span className="loading loading-spinner loading-xs" />
                      Memproses Checkout...
                    </>
                  ) : paymentMethod === "cod" ? (
                    "Buat Pesanan (COD)"
                  ) : paymentProofUrl ? (
                    "Buat Pesanan & Kirim Bukti"
                  ) : (
                    "Buat Pesanan"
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
