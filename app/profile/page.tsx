"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Heart,
  MapPin,
  Package,
  Pencil,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import Footer from "@/src/shared/layouts/Footer";
import Navbar from "@/src/shared/layouts/Navbar";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import { AccountTab } from "./_components/AccountTab";
import { AddressesTab } from "./_components/AddressesTab";
import { CancelOrderModal } from "./_components/CancelOrderModal";
import { EditProfileModal } from "./_components/EditProfileModal";
import type { ReviewTarget } from "./_components/OrderCard";
import { OrdersTab } from "./_components/OrdersTab";
import { ReturnOrderModal } from "./_components/ReturnOrderModal";
import { ReviewModal } from "./_components/ReviewModal";
import { WishlistTab } from "./_components/WishlistTab";
import type {
  MemberTab,
  OrderRow,
  SavedAddress,
  UserProfile,
  WishlistItemRow,
} from "./_components/profile.contract";

function ProfileMemberContent({
  initialTab,
  promptCompleteWhatsapp = false,
}: {
  initialTab: MemberTab;
  promptCompleteWhatsapp?: boolean;
}) {
  const { settings } = useStoreSettings();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<MemberTab>(initialTab);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItemRow[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<OrderRow | null>(
    null
  );
  const [returnTarget, setReturnTarget] = useState<OrderRow | null>(null);

  const loadProfile = useCallback(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then(async (meJson) => {
        if (!meJson.data) {
          router.push("/login");
          return;
        }
        setUser(meJson.data);

        const [ordRes, addrRes, wishRes] = await Promise.all([
          fetch("/api/orders"),
          fetch("/api/addresses"),
          fetch("/api/wishlist"),
        ]);
        if (ordRes.ok) {
          const ordJson = await ordRes.json();
          setOrders(ordJson.data ?? []);
        }
        if (addrRes.ok) {
          const addrJson = await addrRes.json();
          setAddresses(addrJson.data ?? []);
        }
        if (wishRes.ok) {
          const wishJson = await wishRes.json();
          setWishlist(wishJson.data ?? []);
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, [router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  const handleRemoveWishlist = async (productId: number) => {
    const res = await fetch(`/api/wishlist?productId=${productId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setWishlist((prev) => prev.filter((item) => item.id !== productId));
      setMsg("Produk dihapus dari wishlist");
    }
  };

  const needPaymentCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "pending" &&
          o.paymentMethod !== "cod" &&
          (o.paymentStatus === "unpaid" || o.paymentStatus === "rejected")
      ).length,
    [orders]
  );

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {loading || !user ? (
          <div className="space-y-6">
            <div className="skeleton h-44 w-full rounded-3xl" />
            <div className="skeleton h-80 w-full rounded-3xl" />
          </div>
        ) : (
          <div className="space-y-6">
            <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-neutral via-stone-900 to-neutral p-6 text-neutral-content shadow-lg sm:p-8">
              <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-primary/25 blur-3xl" />
              <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="flex items-center gap-4 sm:gap-5">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullname}
                      className="h-18 w-18 rounded-2xl border-2 border-neutral-content/20 object-cover shadow-md sm:h-20 sm:w-20"
                    />
                  ) : (
                    <div className="flex h-18 w-18 items-center justify-center rounded-2xl border border-neutral-content/15 bg-primary/25 text-2xl font-extrabold text-neutral-content sm:h-20 sm:w-20">
                      {user.fullname.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-content/10 px-2.5 py-0.5 text-[11px] font-bold text-accent">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Member {settings.storeName}
                    </span>
                    <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                      {user.fullname}
                    </h1>
                    <p className="text-xs text-neutral-content/70 sm:text-sm">
                      @{user.username} &bull; {user.email}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-4 rounded-2xl border border-neutral-content/12 bg-neutral-content/6 px-4 py-2.5 backdrop-blur-xs">
                    <div className="text-center">
                      <span className="block text-lg font-extrabold tabular-nums">
                        {orders.length}
                      </span>
                      <span className="text-[11px] text-neutral-content/60">
                        Pesanan
                      </span>
                    </div>
                    <div className="h-7 w-px bg-neutral-content/15" />
                    <div className="text-center">
                      <span className="block text-lg font-extrabold tabular-nums">
                        {addresses.length}
                      </span>
                      <span className="text-[11px] text-neutral-content/60">
                        Alamat
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(true)}
                    className="btn btn-sm h-10 rounded-full border-neutral-content/25 bg-neutral-content/10 px-4 font-semibold text-neutral-content hover:bg-neutral-content hover:text-neutral"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Profil
                  </button>
                </div>
              </div>

              <div className="relative z-10 mt-7 flex gap-2 overflow-x-auto border-t border-neutral-content/12 pt-5">
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                    activeTab === "orders"
                      ? "bg-primary text-primary-content shadow-sm"
                      : "bg-neutral-content/8 text-neutral-content/75 hover:bg-neutral-content/15 hover:text-neutral-content"
                  }`}
                >
                  <Package className="h-4 w-4" />
                  Pesanan Saya
                  {needPaymentCount > 0 && (
                    <span className="badge badge-warning badge-xs font-extrabold">
                      {needPaymentCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("wishlist")}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                    activeTab === "wishlist"
                      ? "bg-primary text-primary-content shadow-sm"
                      : "bg-neutral-content/8 text-neutral-content/75 hover:bg-neutral-content/15 hover:text-neutral-content"
                  }`}
                >
                  <Heart className="h-4 w-4" />
                  Wishlist ({wishlist.length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("addresses")}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                    activeTab === "addresses"
                      ? "bg-primary text-primary-content shadow-sm"
                      : "bg-neutral-content/8 text-neutral-content/75 hover:bg-neutral-content/15 hover:text-neutral-content"
                  }`}
                >
                  <MapPin className="h-4 w-4" />
                  Buku Alamat ({addresses.length})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("account")}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                    activeTab === "account"
                      ? "bg-primary text-primary-content shadow-sm"
                      : "bg-neutral-content/8 text-neutral-content/75 hover:bg-neutral-content/15 hover:text-neutral-content"
                  }`}
                >
                  <User className="h-4 w-4" />
                  Detail Akun
                </button>
              </div>
            </section>

            {msg && (
              <div className="alert alert-success alert-soft flex items-center justify-between rounded-2xl text-sm font-semibold">
                <span>{msg}</span>
                <button
                  type="button"
                  onClick={() => setMsg(null)}
                  className="btn btn-ghost btn-circle btn-xs"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {activeTab === "orders" && (
              <OrdersTab
                orders={orders}
                nowMs={nowMs}
                onRefresh={loadProfile}
                onMessage={setMsg}
                onOpenCancel={setCancelOrderTarget}
                onOpenReturn={setReturnTarget}
                onOpenReview={setReviewTarget}
              />
            )}

            {activeTab === "wishlist" && (
              <WishlistTab wishlist={wishlist} onRemove={handleRemoveWishlist} />
            )}

            {activeTab === "addresses" && (
              <AddressesTab
                user={user}
                addresses={addresses}
                onRefresh={loadProfile}
                onMessage={setMsg}
              />
            )}

            {activeTab === "account" && (
              <AccountTab
                key={user.whatsappNumber ?? ""}
                user={user}
                promptCompleteWhatsapp={promptCompleteWhatsapp}
                onOpenEditProfile={() => setProfileModalOpen(true)}
                onRefresh={loadProfile}
                onMessage={setMsg}
              />
            )}
          </div>
        )}
      </main>

      {profileModalOpen && user && (
        <EditProfileModal
          user={user}
          onClose={() => setProfileModalOpen(false)}
          onSaved={(updated) => {
            setUser(updated);
            setMsg("Profil berhasil diperbarui");
            setProfileModalOpen(false);
          }}
        />
      )}

      {reviewTarget && (
        <ReviewModal
          initialTarget={reviewTarget}
          onClose={() => setReviewTarget(null)}
          onSubmitted={(message) => {
            setMsg(message);
            setReviewTarget(null);
            loadProfile();
          }}
        />
      )}

      {cancelOrderTarget && (
        <CancelOrderModal
          order={cancelOrderTarget}
          onClose={() => setCancelOrderTarget(null)}
          onCancelled={(message) => {
            setMsg(message);
            setCancelOrderTarget(null);
            loadProfile();
          }}
        />
      )}

      {returnTarget && (
        <ReturnOrderModal
          order={returnTarget}
          defaultAccountHolder={user?.fullname ?? ""}
          onClose={() => setReturnTarget(null)}
          onSubmitted={(message) => {
            setMsg(message);
            setReturnTarget(null);
            loadProfile();
          }}
        />
      )}

      <Footer />
    </div>
  );
}

function ProfileTabBridge() {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const promptCompleteWhatsapp = searchParams.get("complete_whatsapp") === "1";
  const initialTab: MemberTab =
    rawTab === "addresses" || rawTab === "account" || rawTab === "wishlist"
      ? rawTab
      : "orders";

  return (
    <ProfileMemberContent
      key={`${initialTab}-${promptCompleteWhatsapp ? "wa" : "std"}`}
      initialTab={initialTab}
      promptCompleteWhatsapp={promptCompleteWhatsapp}
    />
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-base-200">
          <Navbar />
          <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10 sm:px-6 lg:px-8">
            <div className="skeleton h-44 w-full rounded-3xl" />
            <div className="skeleton h-80 w-full rounded-3xl" />
          </div>
          <Footer />
        </div>
      }
    >
      <ProfileTabBridge />
    </Suspense>
  );
}
