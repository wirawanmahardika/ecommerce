"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Banknote,
  Building2,
  Check,
  ChevronRight,
  Copy,
  CreditCard,
  ExternalLink,
  ImagePlus,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  QrCode,
  ShoppingBag,
  TicketPercent,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import {
  calculateShippingOptions,
  formatWeight,
  type ShippingServiceId,
} from "@/src/shared/lib/shipping";
import { formatCurrency } from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import {
  formatAddressDisplay,
  INDONESIA_PROVINCES,
} from "@/src/modules/addresses/client";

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
  weightGrams?: number;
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

function CartPageContent({ preselectId }: { preselectId: number | null }) {
  const { settings } = useStoreSettings();
  const [items, setItems] = useState<CartItemRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectionInitialized, setSelectionInitialized] = useState(false);
  const [buyerNote, setBuyerNote] = useState("");
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | "manual">(
    "manual"
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [shippingService, setShippingService] =
    useState<ShippingServiceId>("reguler");
  const [manualProvince, setManualProvince] = useState("DKI Jakarta");
  const [paymentProofUrl, setPaymentProofUrl] = useState<string>("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [shippingAddress, setShippingAddress] = useState("");
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<AppliedVoucher | null>(
    null
  );
  const [applyingVoucher, setApplyingVoucher] = useState(false);
  const [voucherMsg, setVoucherMsg] = useState<string | null>(null);
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [whatsappVerified, setWhatsappVerified] = useState(true);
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
        setWhatsappVerified(Boolean(meJson.data.whatsappVerified));

        if (cartRes.ok) {
          const cartJson = await cartRes.json();
          const loaded = (cartJson.data ?? []) as CartItemRow[];
          setItems(loaded);
          setSelectedIds((prev) => {
            if (!selectionInitialized) {
              if (preselectId && loaded.some((i) => i.id === preselectId)) {
                return [preselectId];
              }
              return loaded.map((i) => i.id);
            }
            const validIds = new Set(loaded.map((i) => i.id));
            return prev.filter((id) => validIds.has(id));
          });
          setSelectionInitialized(true);
        }

        if (addrRes.ok) {
          const addrJson = await addrRes.json();
          const addrList = (addrJson.data ?? []) as SavedAddress[];
          setAddresses(addrList);
          setSelectedAddressId((prev) => {
            if (prev !== "manual" && addrList.some((a) => a.id === prev)) {
              return prev;
            }
            const defaultAddr =
              addrList.find((a) => a.isDefault) ?? addrList[0];
            return defaultAddr ? defaultAddr.id : "manual";
          });
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, [router, preselectId, selectionInitialized]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const selectedItems = items.filter((i) => selectedIds.includes(i.id));
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const toggleSelectAll = () => {
    setAppliedVoucher(null);
    setVoucherMsg(null);
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.id));
    }
  };

  const toggleSelectItem = (cartItemId: number) => {
    setAppliedVoucher(null);
    setVoucherMsg(null);
    setSelectedIds((prev) =>
      prev.includes(cartItemId)
        ? prev.filter((id) => id !== cartItemId)
        : [...prev, cartItemId]
    );
  };

  const subtotal = selectedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const totalWeightGrams = selectedItems.reduce(
    (sum, i) => sum + (i.weightGrams ?? 500) * i.quantity,
    0
  );
  const selectedSavedAddress =
    selectedAddressId !== "manual"
      ? addresses.find((a) => a.id === selectedAddressId) ?? null
      : null;
  const activeProvince = selectedSavedAddress
    ? selectedSavedAddress.province
    : manualProvince;
  const shippingOptions = calculateShippingOptions({
    province: activeProvince,
    totalWeightGrams: totalWeightGrams || 500,
    subtotal,
    config: settings.shippingConfig,
    fallbackBaseRate: settings.shippingFee,
  });
  const selectedShipping =
    shippingOptions.find((opt) => opt.serviceId === shippingService) ??
    shippingOptions[1];
  const discountAmount = appliedVoucher
    ? Math.min(appliedVoucher.discountAmount, subtotal)
    : 0;
  const shippingFee = selectedItems.length > 0 ? selectedShipping.fee : 0;
  const total = Math.max(0, subtotal - discountAmount) + shippingFee;
  const cartCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const selectedCount = selectedItems.reduce((sum, i) => sum + i.quantity, 0);
  const freeShippingMin = settings.shippingConfig?.freeShippingMinSubtotal ?? 0;
  const freeShippingRemaining =
    freeShippingMin > 0 ? Math.max(0, freeShippingMin - subtotal) : 0;

  const notifyCartSync = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("tokosedia:cart-updated"));
    }
  };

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
    notifyCartSync();
    loadCart();
  };

  const removeItem = async (cartItemId: number) => {
    await fetch(`/api/cart?cartItemId=${cartItemId}`, { method: "DELETE" });
    setAppliedVoucher(null);
    setVoucherMsg(null);
    notifyCartSync();
    loadCart();
  };

  const handleCopyAccount = (accountNumber: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(accountNumber).catch(() => {});
      setCopiedAccount(accountNumber);
      setTimeout(() => setCopiedAccount(null), 1800);
    }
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
    if (selectedIds.length === 0) {
      setErrorMsg("Pilih minimal 1 produk di keranjang untuk checkout");
      return;
    }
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
          shippingProvince: usingSaved ? null : manualProvince,
          shippingService,
          voucherCode: appliedVoucher ? appliedVoucher.code : null,
          buyerNote: buyerNote.trim() || null,
          cartItemIds: selectedIds,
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
      notifyCartSync();
      router.push("/profile?tab=orders");
    } finally {
      setCheckingOut(false);
    }
  };

  const paymentOptions: Array<{
    id: PaymentMethod;
    title: string;
    subtitle: string;
    icon: typeof Banknote;
    tone: string;
  }> = [
    {
      id: "cod",
      title: "COD (Bayar di Tempat)",
      subtitle: "Bayar tunai langsung ke kurir saat paket tiba",
      icon: Banknote,
      tone: "text-success bg-success/12",
    },
    {
      id: "transfer",
      title: "Transfer Bank",
      subtitle: "Transfer manual ke rekening resmi toko",
      icon: Building2,
      tone: "text-info bg-info/12",
    },
    {
      id: "qris",
      title: "QRIS Instan",
      subtitle: "Scan via m-banking atau e-wallet pilihanmu",
      icon: QrCode,
      tone: "text-primary bg-primary/12",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar cartCountOverride={cartCount} />

      {/* Header Banner */}
      <div className="border-b border-base-300/80 bg-base-100">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <nav className="mb-2 flex items-center gap-1.5 text-xs font-medium text-base-content/55">
            <Link href="/" className="hover:text-primary">
              Beranda
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href="/toko" className="hover:text-primary">
              Katalog
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-semibold text-base-content">
              Keranjang &amp; Checkout
            </span>
          </nav>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Keranjang &amp; Checkout
              </h1>
              <p className="mt-1 text-sm text-base-content/60">
                Selesaikan pesanan Anda dalam satu halaman yang ringkas dan
                aman.
              </p>
            </div>
            {items.length > 0 && (
              <Link
                href="/toko"
                className="text-xs font-bold text-primary hover:underline"
              >
                + Tambah Produk Lainnya
              </Link>
            )}
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-8">
              <div className="skeleton h-52 w-full rounded-3xl" />
              <div className="skeleton h-48 w-full rounded-3xl" />
            </div>
            <div className="lg:col-span-4">
              <div className="skeleton h-96 w-full rounded-3xl" />
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 bg-base-100 px-6 py-24 text-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-base-200 text-base-content/30">
              <ShoppingBag className="h-9 w-9" />
            </div>
            <h2 className="text-xl font-extrabold">
              Tas belanja Anda masih kosong
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-base-content/60">
              Temukan koleksi pakaian, sneakers, dan aksesoris terbaru di
              katalog resmi kami.
            </p>
            <Link
              href="/toko"
              className="btn btn-primary mt-6 rounded-full px-7 font-bold shadow-sm"
            >
              Jelajahi Katalog
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left Structured Checkout Flow */}
            <div className="space-y-6 lg:col-span-8">
              {/* STEP 1: Cart Items */}
              <section className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 px-6 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral text-xs font-extrabold text-neutral-content">
                      1
                    </span>
                    <div>
                      <h2 className="text-base font-extrabold">
                        Daftar Produk ({selectedCount}/{cartCount} item dipilih)
                      </h2>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="checkbox checkbox-primary checkbox-xs"
                      />
                      Pilih Semua
                    </label>
                    <span className="text-xs font-semibold text-base-content/55 tabular-nums">
                      Subtotal: {formatCurrency(subtotal)}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-base-200 px-6">
                  {items.map((item) => {
                    const isChecked = selectedIds.includes(item.id);
                    return (
                    <div
                      key={item.id}
                      className={`flex flex-col gap-4 py-5 transition sm:flex-row sm:items-center ${
                        isChecked ? "" : "opacity-55"
                      }`}
                    >
                      <div className="flex flex-1 items-center gap-4">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectItem(item.id)}
                          aria-label={`Pilih ${item.name}`}
                          className="checkbox checkbox-primary checkbox-sm shrink-0"
                        />
                        <Link
                          href={`/toko/${item.slug || item.productId}`}
                          className="flex h-22 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-base-200 bg-base-200/70 p-2.5"
                        >
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <Package className="h-8 w-8 text-base-content/25" />
                          )}
                        </Link>

                        <div className="min-w-0 flex-1 space-y-1">
                          <Link
                            href={`/toko/${item.slug || item.productId}`}
                            className="line-clamp-1 text-base font-bold text-base-content transition hover:text-primary"
                          >
                            {item.name}
                          </Link>

                          {item.variantName && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                                {item.variantName}
                              </span>
                              {item.variantSku && (
                                <span className="font-mono text-[11px] text-base-content/50">
                                  {item.variantSku}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                            <span className="font-semibold text-base-content/70 tabular-nums">
                              {formatCurrency(item.price)} / item
                            </span>
                            <span className="text-base-content/30">&bull;</span>
                            <span
                              className={
                                item.stock <= 5
                                  ? "font-bold text-warning"
                                  : "text-base-content/55"
                              }
                            >
                              Stok: {item.stock}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 border-t border-base-200 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                        <span className="text-base font-extrabold text-base-content tabular-nums">
                          {formatCurrency(item.price * item.quantity)}
                        </span>

                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-full border border-base-300 bg-base-200/60 p-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateQty(item.id, item.quantity - 1)
                              }
                              className="btn btn-ghost btn-circle btn-xs"
                              aria-label="Kurangi jumlah"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-8 text-center text-xs font-extrabold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={item.quantity >= item.stock}
                              onClick={() =>
                                updateQty(item.id, item.quantity + 1)
                              }
                              className="btn btn-ghost btn-circle btn-xs"
                              aria-label="Tambah jumlah"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label="Hapus produk"
                            title="Hapus dari keranjang"
                            className="btn btn-ghost btn-circle btn-sm text-base-content/45 hover:bg-error/10 hover:text-error"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </section>

              {/* STEP 2: Shipping Address */}
              <section className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 px-6 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral text-xs font-extrabold text-neutral-content">
                      2
                    </span>
                    <div>
                      <h2 className="text-base font-extrabold">
                        Alamat Pengiriman
                      </h2>
                    </div>
                  </div>
                  <Link
                    href="/profile?tab=addresses"
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Kelola Buku Alamat
                  </Link>
                </div>

                <div className="space-y-4 p-6">
                  {addresses.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {addresses.map((addr) => {
                        const selected = selectedAddressId === addr.id;
                        return (
                          <label
                            key={addr.id}
                            className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition-all ${
                              selected
                                ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                                : "border-base-300 bg-base-100 hover:border-primary/45"
                            }`}
                          >
                            <input
                              type="radio"
                              name="shipping_address_choice"
                              checked={selected}
                              onChange={() => setSelectedAddressId(addr.id)}
                              className="sr-only"
                            />
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-extrabold">
                                    {addr.label}
                                  </span>
                                  {addr.isDefault && (
                                    <span className="badge badge-soft badge-primary badge-xs font-bold">
                                      Utama
                                    </span>
                                  )}
                                </div>
                                {selected && (
                                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-content">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </div>

                              <p className="text-xs font-bold text-base-content/85">
                                {addr.recipientName} &bull; {addr.phone}
                              </p>
                              <p className="text-xs leading-relaxed text-base-content/65">
                                {formatAddressDisplay(addr)}
                              </p>
                            </div>

                            {addr.mapsUrl && (
                              <a
                                href={addr.mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                              >
                                <MapPin className="h-3 w-3" />
                                Titik Google Maps
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </label>
                        );
                      })}

                      <label
                        className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition-all ${
                          selectedAddressId === "manual"
                            ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                            : "border-dashed border-base-300 bg-base-200/40 hover:border-primary/45"
                        }`}
                      >
                        <input
                          type="radio"
                          name="shipping_address_choice"
                          checked={selectedAddressId === "manual"}
                          onChange={() => setSelectedAddressId("manual")}
                          className="sr-only"
                        />
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-base-200 text-primary">
                            <MapPin className="h-4.5 w-4.5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold">
                              Alamat Pengiriman Lain
                            </p>
                            <p className="text-xs text-base-content/60">
                              Ketik alamat tujuan secara manual
                            </p>
                          </div>
                        </div>
                        {selectedAddressId === "manual" && (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </label>
                    </div>
                  )}

                  {selectedAddressId === "manual" && (
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-base-content/70">
                          Provinsi Tujuan (untuk perhitungan ongkir)
                        </label>
                        <select
                          value={manualProvince}
                          onChange={(e) => setManualProvince(e.target.value)}
                          className="select select-bordered select-sm h-10 w-full rounded-xl bg-base-200/40 text-sm focus:bg-base-100 sm:max-w-xs"
                        >
                          {INDONESIA_PROVINCES.map((prov) => (
                            <option key={prov} value={prov}>
                              {prov}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-base-content/70">
                          Detail Alamat Lengkap (Nama jalan, nomor rumah,
                          kecamatan, kota, kode pos)
                        </label>
                        <textarea
                          rows={3}
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="Contoh: Jl. Merdeka No. 10, RT 02/RW 04, Kec. Menteng, Jakarta Pusat 10310"
                          className="textarea textarea-bordered w-full rounded-2xl bg-base-200/40 text-sm focus:bg-base-100"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* STEP 3: Shipping Service */}
              <section className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 px-6 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral text-xs font-extrabold text-neutral-content">
                      3
                    </span>
                    <div>
                      <h2 className="text-base font-extrabold">
                        Layanan Pengiriman
                      </h2>
                      <p className="text-xs text-base-content/60">
                        Zona {selectedShipping.zoneLabel} &bull; Berat{" "}
                        {formatWeight(totalWeightGrams || 500)} (
                        {selectedShipping.chargeableKg} kg)
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-base-200 px-3 py-1 text-xs font-semibold text-base-content/75">
                    <Truck className="h-3.5 w-3.5 text-primary" />
                    {activeProvince || "Jawa & Bali"}
                  </span>
                </div>

                <div className="space-y-3 p-6">
                  {freeShippingMin > 0 && (
                    <div
                      className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                        freeShippingRemaining === 0
                          ? "border-success/35 bg-success/10 text-success"
                          : "border-info/30 bg-info/8 text-info"
                      }`}
                    >
                      {freeShippingRemaining === 0 ? (
                        <span>
                          Selamat! Pesananmu memenuhi syarat{" "}
                          <strong>Gratis Ongkir</strong> untuk layanan Hemat
                          &amp; Reguler.
                        </span>
                      ) : (
                        <span>
                          Tambah belanja{" "}
                          <strong className="tabular-nums">
                            {formatCurrency(freeShippingRemaining)}
                          </strong>{" "}
                          lagi untuk mendapatkan Gratis Ongkir (Hemat &amp;
                          Reguler).
                        </span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {shippingOptions.map((opt) => {
                      const active = shippingService === opt.serviceId;
                      return (
                        <label
                          key={opt.serviceId}
                          className={`relative flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border p-4 transition-all ${
                            active
                              ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                              : "border-base-300 bg-base-100 hover:border-primary/45"
                          }`}
                        >
                          <input
                            type="radio"
                            name="shipping_service"
                            checked={active}
                            onChange={() => setShippingService(opt.serviceId)}
                            className="sr-only"
                          />
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-extrabold">
                                {opt.serviceName}
                              </p>
                              <p className="text-[11px] text-base-content/60">
                                {opt.courierLabel}
                              </p>
                            </div>
                            {active && (
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline justify-between gap-2 border-t border-base-200 pt-2">
                            <span className="text-[11px] font-medium text-base-content/60">
                              Est. {opt.etaLabel}
                            </span>
                            {opt.isFreeShipping ? (
                              <span className="flex items-center gap-1.5">
                                <span className="text-[11px] text-base-content/45 line-through tabular-nums">
                                  {formatCurrency(opt.baseFee)}
                                </span>
                                <span className="badge badge-success badge-xs font-bold">
                                  Gratis
                                </span>
                              </span>
                            ) : (
                              <span className="text-sm font-extrabold text-primary tabular-nums">
                                {formatCurrency(opt.fee)}
                              </span>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* STEP 4: Payment Method & Proof */}
              <section className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
                <div className="flex items-center gap-3 border-b border-base-200 px-6 py-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral text-xs font-extrabold text-neutral-content">
                    4
                  </span>
                  <h2 className="text-base font-extrabold">
                    Metode Pembayaran
                  </h2>
                </div>

                <div className="space-y-5 p-6">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {paymentOptions.map((opt) => {
                      const Icon = opt.icon;
                      const active = paymentMethod === opt.id;
                      return (
                        <label
                          key={opt.id}
                          className={`relative flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                            active
                              ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                              : "border-base-300 bg-base-100 hover:border-primary/45"
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment_method"
                            checked={active}
                            onChange={() => setPaymentMethod(opt.id)}
                            className="sr-only"
                          />
                          <div className="flex items-center justify-between">
                            <div
                              className={`flex h-10 w-10 items-center justify-center rounded-xl ${opt.tone}`}
                            >
                              <Icon className="h-5 w-5" />
                            </div>
                            {active && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-content">
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-extrabold">
                              {opt.title}
                            </p>
                            <p className="mt-0.5 text-xs leading-relaxed text-base-content/60">
                              {opt.subtitle}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {/* Transfer Instructions */}
                  {paymentMethod === "transfer" && (
                    <div className="space-y-3 rounded-2xl border border-info/25 bg-info/6 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-info">
                          Rekening Tujuan Transfer
                        </span>
                        <span className="text-xs font-bold text-base-content tabular-nums">
                          Nominal: {formatCurrency(total)}
                        </span>
                      </div>

                      {settings.bankAccounts.length > 0 ? (
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {settings.bankAccounts.map((acc, idx) => {
                            const isCopied =
                              copiedAccount === acc.accountNumber;
                            return (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-3 rounded-xl border border-base-300 bg-base-100 p-3.5 shadow-2xs"
                              >
                                <div className="min-w-0">
                                  <span className="badge badge-soft badge-info badge-xs font-bold">
                                    {acc.bankName}
                                  </span>
                                  <p className="mt-1 font-mono text-sm font-extrabold text-base-content">
                                    {acc.accountNumber}
                                  </p>
                                  <p className="truncate text-xs text-base-content/60">
                                    a.n. {acc.accountHolder}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyAccount(acc.accountNumber)
                                  }
                                  className="btn btn-ghost btn-xs shrink-0 gap-1 rounded-lg border border-base-300"
                                >
                                  {isCopied ? (
                                    <>
                                      <Check className="h-3 w-3 text-success" />
                                      Tersalin
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      Salin
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-base-content/70">
                          Silakan hubungi admin toko untuk konfirmasi nomor
                          rekening tujuan.
                        </p>
                      )}
                    </div>
                  )}

                  {/* QRIS Instructions */}
                  {paymentMethod === "qris" && (
                    <div className="flex flex-col items-center gap-4 rounded-2xl border border-primary/25 bg-primary/6 p-5 sm:flex-row">
                      {settings.qrisImageUrl ? (
                        <div className="shrink-0 rounded-2xl border border-base-300 bg-white p-3 shadow-xs">
                          <img
                            src={settings.qrisImageUrl}
                            alt="Kode QRIS"
                            className="h-40 w-40 object-contain"
                          />
                        </div>
                      ) : (
                        <div className="flex h-32 w-32 shrink-0 flex-col items-center justify-center rounded-2xl border border-dashed border-primary/40 bg-base-100 text-primary">
                          <QrCode className="h-10 w-10" />
                          <span className="mt-1 text-[10px] font-bold">
                            QRIS Toko
                          </span>
                        </div>
                      )}
                      <div className="space-y-1.5 text-center sm:text-left">
                        <span className="badge badge-soft badge-primary badge-xs font-bold">
                          QRIS National Standard
                        </span>
                        <h3 className="text-base font-extrabold">
                          {settings.qrisMerchantName || settings.storeName}
                        </h3>
                        {settings.qrisNmid && (
                          <p className="font-mono text-xs text-base-content/60">
                            NMID: {settings.qrisNmid}
                          </p>
                        )}
                        <p className="text-xs leading-relaxed text-base-content/75">
                          Pindai kode QR melalui aplikasi m-banking atau
                          e-wallet Anda dengan nominal tepat{" "}
                          <strong className="text-primary tabular-nums">
                            {formatCurrency(total)}
                          </strong>
                          .
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Payment Proof Upload */}
                  {(paymentMethod === "transfer" ||
                    paymentMethod === "qris") && (
                    <div className="space-y-2.5 rounded-2xl border border-dashed border-base-300 bg-base-200/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-base-content">
                          Lampiran Bukti Pembayaran (Opsional saat ini)
                        </span>
                        <span className="text-[11px] text-base-content/60">
                          Unggah sekarang atau maksimal{" "}
                          <strong className="text-base-content">
                            {settings.paymentExpiryHours} jam
                          </strong>{" "}
                          di Pesanan Saya (otomatis batal jika melewati batas)
                        </span>
                      </div>

                      {paymentProofUrl ? (
                        <div className="flex items-center gap-3.5 rounded-xl border border-base-300 bg-base-100 p-3">
                          <img
                            src={paymentProofUrl}
                            alt="Bukti pembayaran"
                            className="h-16 w-16 rounded-xl border border-base-200 object-cover"
                          />
                          <div className="min-w-0 flex-1 text-xs">
                            <p className="font-bold text-success">
                              Bukti pembayaran siap dikirim
                            </p>
                            <a
                              href={paymentProofUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                            >
                              Pratinjau gambar penuh
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPaymentProofUrl("")}
                            className="btn btn-ghost btn-circle btn-sm text-error"
                            aria-label="Hapus bukti bayar"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-base-300 bg-base-100 px-4 py-5 text-center transition hover:border-primary hover:bg-primary/4">
                          <ImagePlus className="h-6 w-6 text-primary" />
                          <span className="text-xs font-bold">
                            {uploadingProof
                              ? "Mengunggah bukti pembayaran..."
                              : "Klik untuk memilih foto / tangkapan layar bukti bayar"}
                          </span>
                          <span className="text-[11px] text-base-content/50">
                            Format JPG, PNG, atau WebP
                          </span>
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
              </section>
            </div>

            {/* Right Sticky Order Summary Receipt */}
            <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
              {/* Promo Voucher Ticket Card */}
              <div className="rounded-3xl border border-base-300/85 bg-base-100 p-5 shadow-xs">
                <div className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-base-content/60">
                  <TicketPercent className="h-4 w-4 text-primary" />
                  <span>Voucher Promo</span>
                </div>

                {appliedVoucher ? (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-success/35 bg-success/10 px-3.5 py-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-sm font-extrabold text-success">
                          {appliedVoucher.code}
                        </span>
                        <span className="badge badge-success badge-xs font-bold">
                          Aktif
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-base-content/75 tabular-nums">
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
                      className="btn btn-ghost btn-circle btn-xs"
                      aria-label="Lepas voucher"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) =>
                        setVoucherInput(e.target.value.toUpperCase())
                      }
                      placeholder="KODE PROMO"
                      className="input input-bordered input-sm h-10 flex-1 rounded-xl font-mono text-xs font-bold uppercase"
                    />
                    <button
                      type="button"
                      disabled={applyingVoucher}
                      onClick={handleApplyVoucher}
                      className="btn btn-neutral btn-sm h-10 rounded-xl px-4 font-bold"
                    >
                      {applyingVoucher ? "..." : "Pakai"}
                    </button>
                  </div>
                )}
                {voucherMsg && (
                  <p className="mt-2 text-xs font-medium text-error">
                    {voucherMsg}
                  </p>
                )}
              </div>

              {/* Financial Receipt Card */}
              <div className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-sm">
                <h2 className="text-base font-extrabold">
                  Ringkasan Pembayaran
                </h2>

                <fieldset className="fieldset mt-3">
                  <legend className="fieldset-legend text-xs font-bold">
                    Catatan untuk Penjual (Opsional)
                  </legend>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={buyerNote}
                    onChange={(e) => setBuyerNote(e.target.value)}
                    placeholder="Contoh: Bungkus kado, atau warna cadangan hitam jika habis..."
                    className="textarea textarea-bordered textarea-sm w-full rounded-xl text-xs"
                  />
                </fieldset>

                <div className="mt-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between text-base-content/70">
                    <span>Subtotal ({selectedCount} barang)</span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(subtotal)}
                    </span>
                  </div>

                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between font-semibold text-success">
                      <span>Diskon ({appliedVoucher?.code})</span>
                      <span className="tabular-nums">
                        &minus;{formatCurrency(discountAmount)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-base-content/70">
                    <span>
                      Ongkir ({selectedShipping.serviceName} &bull;{" "}
                      {selectedShipping.chargeableKg} kg)
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${
                        shippingFee === 0 ? "text-success" : ""
                      }`}
                    >
                      {shippingFee === 0
                        ? "Gratis"
                        : formatCurrency(shippingFee)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-base-content/70">
                    <span>Metode Bayar</span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-base-content">
                      <CreditCard className="h-3.5 w-3.5 text-primary" />
                      {paymentMethod === "cod"
                        ? "COD"
                        : paymentMethod === "transfer"
                          ? "Transfer Bank"
                          : "QRIS"}
                    </span>
                  </div>

                  <div className="my-2 border-t border-dashed border-base-300 pt-3">
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-extrabold">
                        Total Tagihan
                      </span>
                      <span className="text-2xl font-extrabold tracking-tight text-primary tabular-nums">
                        {formatCurrency(total)}
                      </span>
                    </div>
                  </div>
                </div>

                {!whatsappVerified && (
                  <div
                    role="alert"
                    className="alert alert-warning alert-soft mt-4 flex flex-col items-start gap-2.5 rounded-2xl text-xs font-semibold"
                  >
                    <span>
                      Nomor WhatsApp Anda belum terverifikasi. Verifikasi
                      WhatsApp melalui OTP terlebih dahulu untuk melanjutkan
                      transaksi.
                    </span>
                    <Link
                      href="/profile?tab=account"
                      className="btn btn-warning btn-xs rounded-full font-bold"
                    >
                      Verifikasi WhatsApp Sekarang
                    </Link>
                  </div>
                )}

                {errorMsg && (
                  <div className="alert alert-error alert-soft mt-4 rounded-2xl text-xs font-semibold">
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    checkingOut ||
                    uploadingProof ||
                    selectedItems.length === 0 ||
                    !whatsappVerified
                  }
                  onClick={handleCheckout}
                  className="btn btn-primary mt-5 h-12 w-full rounded-2xl font-bold shadow-md shadow-primary/20"
                >
                  {checkingOut ? (
                    <>
                      <span className="loading loading-spinner loading-xs" />
                      Memproses Pesanan...
                    </>
                  ) : paymentMethod === "cod" ? (
                    <>
                      Buat Pesanan (COD)
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : paymentProofUrl ? (
                    <>
                      Buat Pesanan &amp; Kirim Bukti
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      Buat Pesanan Sekarang
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>

                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-base-content/55">
                  <Lock className="h-3 w-3 text-success" />
                  <span>Stok &amp; kuota voucher dikunci secara atomik</span>
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

function CartPageBridge() {
  const searchParams = useSearchParams();
  const selectRaw = searchParams.get("select");
  const parsed = selectRaw ? parseInt(selectRaw, 10) : NaN;
  const preselectId = Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  return <CartPageContent preselectId={preselectId} />;
}

export default function CartPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-base-200">
          <Navbar />
          <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
            <div className="skeleton h-96 w-full rounded-3xl" />
          </div>
          <Footer />
        </div>
      }
    >
      <CartPageBridge />
    </Suspense>
  );
}
