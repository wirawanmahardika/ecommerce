"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import {
  calculateShippingOptions,
  type ShippingServiceId,
} from "@/src/shared/lib/shipping";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import type {
  AppliedVoucher,
  CartItemRow,
  PaymentMethod,
  SavedAddress,
} from "./_components/cart.contract";
import CartAddressSection from "./_components/CartAddressSection";
import { CartEmptyState, CartLoadingSkeleton } from "./_components/CartEmptyState";
import CartHeaderBanner from "./_components/CartHeaderBanner";
import CartItemsSection from "./_components/CartItemsSection";
import CartPaymentSection from "./_components/CartPaymentSection";
import CartShippingSection from "./_components/CartShippingSection";
import CartSummarySidebar from "./_components/CartSummarySidebar";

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
  const [appliedVoucher, setAppliedVoucher] = useState<AppliedVoucher | null>(
    null
  );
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
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((i) => i.id));
    }
  };

  const toggleSelectItem = (cartItemId: number) => {
    setAppliedVoucher(null);
    setSelectedIds((prev) =>
      prev.includes(cartItemId)
        ? prev.filter((id) => id !== cartItemId)
        : [...prev, cartItemId]
    );
  };

  const subtotal = selectedItems.reduce(
    (sum, i) => sum + i.price * i.quantity,
    0
  );
  const totalWeightGrams = selectedItems.reduce(
    (sum, i) => sum + (i.weightGrams ?? 500) * i.quantity,
    0
  );
  const selectedSavedAddress =
    selectedAddressId !== "manual"
      ? (addresses.find((a) => a.id === selectedAddressId) ?? null)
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
    notifyCartSync();
    loadCart();
  };

  const removeItem = async (cartItemId: number) => {
    await fetch(`/api/cart?cartItemId=${cartItemId}`, { method: "DELETE" });
    setAppliedVoucher(null);
    notifyCartSync();
    loadCart();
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

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar cartCountOverride={cartCount} />

      <CartHeaderBanner hasItems={items.length > 0} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {loading ? (
          <CartLoadingSkeleton />
        ) : items.length === 0 ? (
          <CartEmptyState />
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-6 lg:col-span-8">
              <CartItemsSection
                items={items}
                selectedIds={selectedIds}
                allSelected={allSelected}
                selectedCount={selectedCount}
                cartCount={cartCount}
                subtotal={subtotal}
                onToggleSelectAll={toggleSelectAll}
                onToggleSelectItem={toggleSelectItem}
                onUpdateQty={updateQty}
                onRemoveItem={removeItem}
              />

              <CartAddressSection
                addresses={addresses}
                selectedAddressId={selectedAddressId}
                manualProvince={manualProvince}
                shippingAddress={shippingAddress}
                onSelectAddress={setSelectedAddressId}
                onChangeManualProvince={setManualProvince}
                onChangeShippingAddress={setShippingAddress}
              />

              <CartShippingSection
                activeProvince={activeProvince}
                totalWeightGrams={totalWeightGrams}
                shippingOptions={shippingOptions}
                selectedShipping={selectedShipping}
                shippingService={shippingService}
                freeShippingMin={freeShippingMin}
                freeShippingRemaining={freeShippingRemaining}
                onSelectService={setShippingService}
              />

              <CartPaymentSection
                paymentMethod={paymentMethod}
                total={total}
                settings={settings}
                paymentProofUrl={paymentProofUrl}
                uploadingProof={uploadingProof}
                onSelectPaymentMethod={setPaymentMethod}
                onUploadProof={handleUploadProof}
                onClearProof={() => setPaymentProofUrl("")}
              />
            </div>

            <CartSummarySidebar
              selectedCount={selectedCount}
              hasSelectedItems={selectedItems.length > 0}
              subtotal={subtotal}
              discountAmount={discountAmount}
              shippingFee={shippingFee}
              total={total}
              selectedShipping={selectedShipping}
              paymentMethod={paymentMethod}
              paymentProofUrl={paymentProofUrl}
              buyerNote={buyerNote}
              appliedVoucher={appliedVoucher}
              whatsappVerified={whatsappVerified}
              errorMsg={errorMsg}
              checkingOut={checkingOut}
              uploadingProof={uploadingProof}
              onChangeBuyerNote={setBuyerNote}
              onAppliedVoucherChange={setAppliedVoucher}
              onClearError={() => setErrorMsg(null)}
              onCheckout={handleCheckout}
            />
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
