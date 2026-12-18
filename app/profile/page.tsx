"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  MapPin,
  MessageSquarePlus,
  Package,
  Pencil,
  Plus,
  Star,
  TicketPercent,
  Trash2,
  Truck,
  Upload,
  User,
  X,
} from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { formatBankAccountsSummary } from "@/src/shared/lib/store-settings";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import {
  formatAddressDisplay,
  getCitiesByProvince,
  INDONESIA_PROVINCES,
} from "@/src/modules/addresses/client";

interface UserProfile {
  id: string;
  fullname: string;
  username: string;
  email: string;
  avatarUrl?: string | null;
  role?: string;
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

interface OrderStatusHistoryItem {
  id: number;
  status: string;
  note: string | null;
  actorName: string | null;
  createdAt: string;
}

interface OrderReviewSummary {
  id: number;
  productId: number;
  rating: number;
  comment: string | null;
}

interface OrderRow {
  id: number;
  status: string;
  paymentMethod: "cod" | "transfer" | "qris";
  paymentStatus: "unpaid" | "waiting_verification" | "paid" | "rejected";
  paymentProofUrl?: string | null;
  paymentNote?: string | null;
  voucherCode?: string | null;
  discountAmount?: number;
  totalAmount: number;
  shippingAddress: string;
  courier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
  items: Array<{
    id: number;
    productId: number;
    productName?: string;
    variantName?: string | null;
    variantSku?: string | null;
    quantity: number;
    totalPrice: number;
    product?: { name: string; imageUrl: string | null } | null;
  }>;
  statusHistory?: OrderStatusHistoryItem[];
  reviews?: OrderReviewSummary[];
}

const EMPTY_ADDRESS = {
  label: "Rumah",
  recipientName: "",
  phone: "",
  addressLine: "",
  province: "",
  city: "",
  district: "",
  postalCode: "",
  mapsUrl: "",
  isDefault: true,
};

export default function ProfilePage() {
  const { settings } = useStoreSettings();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [uploadingOrderId, setUploadingOrderId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullname: "",
    username: "",
    email: "",
    avatarUrl: "" as string | null,
  });
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<number | null>(null);
  const [addrForm, setAddrForm] = useState(EMPTY_ADDRESS);
  const [addrError, setAddrError] = useState<string | null>(null);
  const [savingAddr, setSavingAddr] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<{
    orderId: number;
    productId: number;
    productName: string;
    rating: number;
    comment: string;
  } | null>(null);
  const [savingReview, setSavingReview] = useState(false);
  const router = useRouter();

  const loadProfile = useCallback(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then(async (meJson) => {
        if (!meJson.data) {
          router.push("/login");
          return;
        }
        setUser(meJson.data);

        const [ordRes, addrRes] = await Promise.all([
          fetch("/api/orders"),
          fetch("/api/addresses"),
        ]);
        if (ordRes.ok) {
          const ordJson = await ordRes.json();
          setOrders(ordJson.data ?? []);
        }
        if (addrRes.ok) {
          const addrJson = await addrRes.json();
          setAddresses(addrJson.data ?? []);
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, [router]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleUploadPaymentProof = async (orderId: number, file: File) => {
    setMsg(null);
    setUploadingOrderId(orderId);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "payments");
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok) {
        setMsg(uploadJson.message ?? "Gagal mengunggah gambar bukti bayar");
        return;
      }

      const proofRes = await fetch(`/api/orders/${orderId}/payment-proof`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentProofUrl: uploadJson.data.url }),
      });
      const proofJson = await proofRes.json();
      if (!proofRes.ok) {
        setMsg(proofJson.message ?? "Gagal menyimpan bukti pembayaran");
        return;
      }
      setMsg(
        `Bukti pembayaran pesanan #${orderId} berhasil diunggah, menunggu validasi admin.`
      );
      loadProfile();
    } catch {
      setMsg("Terjadi kesalahan saat mengunggah bukti pembayaran");
    } finally {
      setUploadingOrderId(null);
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

  const openEditProfileModal = () => {
    if (!user) return;
    setProfileError(null);
    setProfileForm({
      fullname: user.fullname,
      username: user.username,
      email: user.email,
      avatarUrl: user.avatarUrl ?? null,
    });
    setProfileModalOpen(true);
  };

  const handleUploadAvatar = async (file: File) => {
    setUploadingAvatar(true);
    setProfileError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "avatars");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileError(json.message ?? "Gagal mengunggah foto profil");
        return;
      }
      setProfileForm((prev) => ({ ...prev, avatarUrl: json.data.url }));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullname: profileForm.fullname,
          username: profileForm.username,
          email: profileForm.email,
          avatarUrl: profileForm.avatarUrl || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileError(json.message ?? "Gagal memperbarui profil");
        return;
      }
      setUser(json.data);
      setMsg("Profil berhasil diperbarui");
      setProfileModalOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const closeAddressModal = () => {
    setAddressModalOpen(false);
    setEditingAddressId(null);
    setAddrError(null);
    setAddrForm(EMPTY_ADDRESS);
  };

  const openEditAddressModal = (addr: SavedAddress) => {
    setEditingAddressId(addr.id);
    setAddrError(null);
    setAddrForm({
      label: addr.label,
      recipientName: addr.recipientName,
      phone: addr.phone,
      addressLine: addr.addressLine,
      province: addr.province ?? "",
      city: addr.city,
      district: addr.district ?? "",
      postalCode: addr.postalCode,
      mapsUrl: addr.mapsUrl ?? "",
      isDefault: addr.isDefault,
    });
    setAddressModalOpen(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddr(true);
    setAddrError(null);
    setMsg(null);
    const isEditing = editingAddressId !== null;
    try {
      const res = await fetch(
        isEditing ? `/api/addresses/${editingAddressId}` : "/api/addresses",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(addrForm),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setAddrError(json.message ?? "Gagal menyimpan alamat");
        return;
      }
      setMsg(
        isEditing
          ? "Alamat berhasil diperbarui"
          : "Alamat baru berhasil disimpan"
      );
      closeAddressModal();
      loadProfile();
    } finally {
      setSavingAddr(false);
    }
  };

  const handleSetDefaultAddress = async (addressId: number) => {
    const res = await fetch(`/api/addresses/${addressId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) {
      setMsg("Alamat utama diperbarui");
      loadProfile();
    }
  };

  const handleDeleteAddress = async (addressId: number) => {
    const res = await fetch(`/api/addresses/${addressId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setMsg("Alamat berhasil dihapus");
      loadProfile();
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSavingReview(true);
    setMsg(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: reviewTarget.orderId,
          productId: reviewTarget.productId,
          rating: reviewTarget.rating,
          comment: reviewTarget.comment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg(json.message ?? "Gagal mengirim ulasan");
        return;
      }
      setMsg(json.message ?? "Ulasan berhasil disimpan!");
      setReviewTarget(null);
      loadProfile();
    } finally {
      setSavingReview(false);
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

  const paymentBadge = (
    method: OrderRow["paymentMethod"],
    status: OrderRow["paymentStatus"]
  ) => {
    const methodLabel: Record<OrderRow["paymentMethod"], string> = {
      cod: "COD",
      transfer: "Transfer Bank",
      qris: "QRIS",
    };
    const statusMap: Record<
      OrderRow["paymentStatus"],
      { label: string; cls: string }
    > = {
      unpaid: {
        label: method === "cod" ? "Bayar di Tempat" : "Belum Upload Bukti",
        cls: method === "cod" ? "badge-ghost" : "badge-warning",
      },
      waiting_verification: {
        label: "Menunggu Validasi",
        cls: "badge-info",
      },
      paid: {
        label: "Lunas",
        cls: "badge-success",
      },
      rejected: {
        label: "Bukti Ditolak",
        cls: "badge-error",
      },
    };
    const info = statusMap[status] ?? { label: status, cls: "badge-ghost" };
    return (
      <>
        <span className="badge badge-outline badge-xs gap-1 font-medium">
          <CreditCard className="h-2.5 w-2.5" />
          {methodLabel[method] ?? method}
        </span>
        <span className={`badge badge-soft badge-xs font-semibold ${info.cls}`}>
          {info.label}
        </span>
      </>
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
            {/* Profile Card */}
            <div className="card card-border bg-base-100 shadow-sm">
              <div className="card-body flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
                <div className="flex items-center gap-4">
                  {user.avatarUrl ? (
                    <div className="avatar">
                      <div className="w-16 rounded-box border border-base-300">
                        <img
                          src={user.avatarUrl}
                          alt={user.fullname}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="avatar avatar-placeholder">
                      <div className="w-16 rounded-box bg-primary/10 text-primary">
                        <User className="h-8 w-8" />
                      </div>
                    </div>
                  )}
                  <div>
                    <h1 className="text-xl font-bold">{user.fullname}</h1>
                    <p className="text-sm text-base-content/60">
                      @{user.username}
                    </p>
                    <p className="text-sm text-base-content/60">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openEditProfileModal}
                  className="btn btn-outline btn-sm gap-1.5"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Profil
                </button>
              </div>
            </div>

            {msg && (
              <div className="alert alert-success alert-soft text-sm font-medium">
                <span>{msg}</span>
              </div>
            )}

            {/* Address Book */}
            <div className="card card-border bg-base-100 shadow-sm">
              <div className="card-body p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-5 w-5 text-primary" />
                    <h2 className="card-title text-lg">
                      Buku Alamat ({addresses.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAddressId(null);
                      setAddrError(null);
                      setAddrForm({
                        ...EMPTY_ADDRESS,
                        recipientName: user.fullname,
                        isDefault: addresses.length === 0,
                      });
                      setAddressModalOpen(true);
                    }}
                    className="btn btn-primary btn-sm gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Alamat
                  </button>
                </div>

                {addresses.length === 0 ? (
                  <p className="py-6 text-center text-sm text-base-content/60">
                    Belum ada alamat tersimpan. Tambahkan alamat untuk mempercepat proses checkout.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className={`card card-border p-4 ${
                          addr.isDefault
                            ? "border-primary/50 bg-primary/5"
                            : "bg-base-100"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1 text-sm">
                            <div className="flex items-center gap-2">
                              <span className="font-bold">{addr.label}</span>
                              {addr.isDefault && (
                                <span className="badge badge-soft badge-primary badge-xs font-semibold">
                                  Utama
                                </span>
                              )}
                            </div>
                            <p className="font-medium">
                              {addr.recipientName} • {addr.phone}
                            </p>
                            <p className="text-xs text-base-content/70">
                              {formatAddressDisplay(addr)}
                            </p>
                            {addr.mapsUrl && (
                              <a
                                href={addr.mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 pt-0.5 text-xs font-medium text-primary hover:underline"
                              >
                                <MapPin className="h-3 w-3" />
                                Lihat di Google Maps
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {!addr.isDefault && (
                              <button
                                type="button"
                                onClick={() => handleSetDefaultAddress(addr.id)}
                                className="btn btn-ghost btn-xs"
                                title="Jadikan alamat utama"
                              >
                                <Star className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditAddressModal(addr)}
                              className="btn btn-ghost btn-xs text-primary"
                              title="Edit alamat"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAddress(addr.id)}
                              className="btn btn-ghost btn-xs text-error"
                              title="Hapus alamat"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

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
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-xs font-bold">
                              Order #{order.id}
                            </span>
                            {statusBadge(order.status)}
                            {paymentBadge(
                              order.paymentMethod,
                              order.paymentStatus
                            )}
                            {order.voucherCode && (
                              <span className="badge badge-soft badge-success badge-xs gap-1 font-mono">
                                <TicketPercent className="h-3 w-3" />
                                {order.voucherCode} (-
                                {formatCurrency(order.discountAmount ?? 0)})
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-base-content/60">
                            {formatDate(order.createdAt)}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {order.items.map((item) => {
                            const existingReview = order.reviews?.find(
                              (r) => r.productId === item.productId
                            );
                            const displayName =
                              item.productName ||
                              item.product?.name ||
                              "Produk";
                            return (
                              <div
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-sm"
                              >
                                <span className="text-base-content/80">
                                  {displayName}
                                  {item.variantName ? (
                                    <span className="badge badge-soft badge-primary badge-xs ml-2 align-middle">
                                      {item.variantName}
                                    </span>
                                  ) : null}{" "}
                                  x{item.quantity}
                                </span>
                                <div className="flex items-center gap-2.5">
                                  {order.status === "completed" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReviewTarget({
                                          orderId: order.id,
                                          productId: item.productId,
                                          productName: displayName,
                                          rating: existingReview?.rating ?? 5,
                                          comment:
                                            existingReview?.comment ?? "",
                                        })
                                      }
                                      className={`btn btn-xs gap-1 ${
                                        existingReview
                                          ? "btn-ghost text-warning"
                                          : "btn-outline btn-primary"
                                      }`}
                                    >
                                      {existingReview ? (
                                        <>
                                          <Star className="h-3 w-3 fill-current" />
                                          {existingReview.rating}/5 (Edit)
                                        </>
                                      ) : (
                                        <>
                                          <MessageSquarePlus className="h-3 w-3" />
                                          Beri Ulasan
                                        </>
                                      )}
                                    </button>
                                  )}
                                  <span className="font-medium">
                                    {formatCurrency(item.totalPrice)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Payment Proof Section for Transfer / QRIS */}
                        {(order.paymentMethod === "transfer" ||
                          order.paymentMethod === "qris") && (
                          <div className="mt-3 rounded-box border border-base-200 bg-base-200/40 p-3 text-xs space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="space-y-0.5">
                                <p className="font-semibold">
                                  Pembayaran{" "}
                                  {order.paymentMethod === "transfer"
                                    ? `Transfer Bank (${formatBankAccountsSummary(settings.bankAccounts)})`
                                    : `QRIS ${settings.qrisMerchantName || settings.storeName}`}
                                </p>
                                {order.paymentStatus === "rejected" &&
                                  order.paymentNote && (
                                    <p className="font-medium text-error">
                                      Catatan Admin: {order.paymentNote}
                                    </p>
                                  )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {order.paymentProofUrl && (
                                  <a
                                    href={order.paymentProofUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn btn-ghost btn-xs gap-1"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    Lihat Bukti
                                  </a>
                                )}

                                {order.status === "pending" &&
                                  (order.paymentStatus === "unpaid" ||
                                    order.paymentStatus === "rejected") && (
                                    <label className="btn btn-primary btn-xs gap-1">
                                      <Upload className="h-3 w-3" />
                                      {uploadingOrderId === order.id
                                        ? "Mengunggah..."
                                        : order.paymentStatus === "rejected"
                                          ? "Unggah Ulang Bukti"
                                          : "Upload Bukti Bayar"}
                                      <input
                                        type="file"
                                        accept="image/*"
                                        disabled={uploadingOrderId === order.id}
                                        className="hidden"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) {
                                            handleUploadPaymentProof(
                                              order.id,
                                              file
                                            );
                                          }
                                          e.target.value = "";
                                        }}
                                      />
                                    </label>
                                  )}
                              </div>
                            </div>
                          </div>
                        )}

                        {order.statusHistory &&
                          order.statusHistory.length > 0 && (
                            <details className="mt-3 rounded-box bg-base-200/50 px-3 py-2 text-xs">
                              <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-base-content/80">
                                <Clock className="h-3.5 w-3.5 text-primary" />
                                Riwayat Status ({order.statusHistory.length})
                              </summary>
                              <ol className="mt-2.5 space-y-2 border-l-2 border-primary/30 pl-3">
                                {order.statusHistory.map((h) => (
                                  <li key={h.id} className="space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-bold capitalize text-base-content">
                                        {h.status}
                                      </span>
                                      <span className="text-[11px] text-base-content/50">
                                        {formatDate(h.createdAt)}
                                      </span>
                                    </div>
                                    {h.note && (
                                      <p className="text-base-content/70">
                                        {h.note}
                                      </p>
                                    )}
                                  </li>
                                ))}
                              </ol>
                            </details>
                          )}

                        {(order.courier || order.trackingNumber) && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-box bg-base-200/70 px-3 py-2 text-xs">
                            <Truck className="h-3.5 w-3.5 text-primary" />
                            <span className="text-base-content/70">Kurir:</span>
                            <span className="font-semibold">
                              {order.courier || "-"}
                            </span>
                            {order.trackingNumber && (
                              <>
                                <span className="text-base-content/40">•</span>
                                <span className="text-base-content/70">
                                  No. Resi:
                                </span>
                                <span className="font-mono font-bold text-primary">
                                  {order.trackingNumber}
                                </span>
                              </>
                            )}
                          </div>
                        )}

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

      {/* Edit Profile Modal */}
      {profileModalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">Edit Profil</h3>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
              {profileError && (
                <div
                  role="alert"
                  className="alert alert-error alert-soft py-2 text-xs"
                >
                  <span>{profileError}</span>
                </div>
              )}

              <div className="flex items-center gap-4 pb-1">
                {profileForm.avatarUrl ? (
                  <div className="avatar">
                    <div className="w-14 rounded-box border border-base-300">
                      <img
                        src={profileForm.avatarUrl}
                        alt={profileForm.fullname || "Avatar"}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="avatar avatar-placeholder">
                    <div className="w-14 rounded-box bg-primary/10 text-primary">
                      <User className="h-7 w-7" />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <label className="btn btn-outline btn-xs cursor-pointer gap-1.5">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingAvatar ? "Mengunggah..." : "Ubah Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingAvatar}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadAvatar(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {profileForm.avatarUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setProfileForm((prev) => ({ ...prev, avatarUrl: null }))
                      }
                      className="btn btn-ghost btn-xs text-error"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">Nama Lengkap</legend>
                <input
                  type="text"
                  required
                  value={profileForm.fullname}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, fullname: e.target.value })
                  }
                  className="input input-bordered input-sm w-full"
                />
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">Username</legend>
                <input
                  type="text"
                  required
                  value={profileForm.username}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, username: e.target.value })
                  }
                  className="input input-bordered input-sm w-full"
                />
                <p className="label text-xs text-base-content/50">
                  Minimal 4 karakter (huruf, angka, atau underscore).
                </p>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">Email</legend>
                <input
                  type="email"
                  required
                  value={profileForm.email}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, email: e.target.value })
                  }
                  className="input input-bordered input-sm w-full"
                />
              </fieldset>

              <div className="modal-action">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="btn btn-ghost btn-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProfile || uploadingAvatar}
                  className="btn btn-primary btn-sm"
                >
                  {savingProfile ? "Menyimpan..." : "Simpan Profil"}
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-black/40"
            onClick={() => setProfileModalOpen(false)}
          />
        </div>
      )}

      {/* Add / Edit Address Modal */}
      {addressModalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-bold">
                {editingAddressId !== null
                  ? "Edit Alamat"
                  : "Tambah Alamat Baru"}
              </h3>
              <button
                type="button"
                onClick={closeAddressModal}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="mt-4 space-y-3">
              {addrError && (
                <div role="alert" className="alert alert-error alert-soft py-2 text-xs">
                  <span>{addrError}</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">Label</legend>
                  <input
                    type="text"
                    required
                    value={addrForm.label}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, label: e.target.value })
                    }
                    placeholder="Rumah / Kantor"
                    className="input input-bordered input-sm w-full"
                  />
                </fieldset>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">No. Telepon</legend>
                  <input
                    type="text"
                    required
                    value={addrForm.phone}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, phone: e.target.value })
                    }
                    placeholder="08123456789"
                    className="input input-bordered input-sm w-full"
                  />
                </fieldset>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">Nama Penerima</legend>
                <input
                  type="text"
                  required
                  value={addrForm.recipientName}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, recipientName: e.target.value })
                  }
                  className="input input-bordered input-sm w-full"
                />
              </fieldset>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">Provinsi</legend>
                  <select
                    required
                    value={addrForm.province}
                    onChange={(e) =>
                      setAddrForm({
                        ...addrForm,
                        province: e.target.value,
                        city: "",
                      })
                    }
                    className="select select-bordered select-sm w-full"
                  >
                    <option value="" disabled>
                      Pilih Provinsi
                    </option>
                    {INDONESIA_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </fieldset>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">
                    Kota/Kabupaten
                  </legend>
                  <select
                    required
                    disabled={!addrForm.province}
                    value={addrForm.city}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, city: e.target.value })
                    }
                    className="select select-bordered select-sm w-full"
                  >
                    <option value="" disabled>
                      {addrForm.province
                        ? "Pilih Kota/Kabupaten"
                        : "Pilih provinsi dulu"}
                    </option>
                    {addrForm.city &&
                      !getCitiesByProvince(addrForm.province).includes(
                        addrForm.city
                      ) && (
                        <option value={addrForm.city}>{addrForm.city}</option>
                      )}
                    {getCitiesByProvince(addrForm.province).map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </fieldset>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">Kecamatan</legend>
                  <input
                    type="text"
                    required
                    value={addrForm.district}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, district: e.target.value })
                    }
                    placeholder="Kebayoran Baru"
                    className="input input-bordered input-sm w-full"
                  />
                </fieldset>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs">Kode Pos</legend>
                  <input
                    type="text"
                    required
                    value={addrForm.postalCode}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, postalCode: e.target.value })
                    }
                    placeholder="12190"
                    className="input input-bordered input-sm w-full"
                  />
                </fieldset>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">
                  Alamat Lengkap & Patokan
                </legend>
                <textarea
                  rows={2}
                  required
                  value={addrForm.addressLine}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, addressLine: e.target.value })
                  }
                  placeholder="Jl. Sudirman No. 12, RT 01/RW 02 (patokan: depan masjid)"
                  className="textarea textarea-bordered textarea-sm w-full"
                />
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">
                  Link Google Maps (Opsional)
                </legend>
                <input
                  type="url"
                  value={addrForm.mapsUrl}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, mapsUrl: e.target.value })
                  }
                  placeholder="https://maps.app.goo.gl/..."
                  className="input input-bordered input-sm w-full"
                />
                <p className="label text-xs text-base-content/50">
                  Tempel link Bagikan Lokasi dari Google Maps untuk membantu kurir.
                </p>
              </fieldset>

              <label className="label cursor-pointer justify-start gap-2.5 p-0 pt-1">
                <input
                  type="checkbox"
                  checked={addrForm.isDefault}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, isDefault: e.target.checked })
                  }
                  className="checkbox checkbox-primary checkbox-sm"
                />
                <span className="text-sm">Jadikan alamat utama</span>
              </label>

              <div className="modal-action">
                <button
                  type="button"
                  onClick={closeAddressModal}
                  className="btn btn-ghost btn-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="btn btn-primary btn-sm"
                >
                  {savingAddr
                    ? "Menyimpan..."
                    : editingAddressId !== null
                      ? "Simpan Perubahan"
                      : "Simpan Alamat"}
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-black/40"
            onClick={closeAddressModal}
          />
        </div>
      )}

      {/* Verified Review Modal */}
      {reviewTarget && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <div>
                <h3 className="text-lg font-bold">Ulas Produk</h3>
                <p className="text-xs text-base-content/60">
                  {reviewTarget.productName} • Order #{reviewTarget.orderId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-base-content/70">
                  Rating Anda
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() =>
                        setReviewTarget({ ...reviewTarget, rating: star })
                      }
                      className="btn btn-ghost btn-square btn-sm"
                      aria-label={`Bintang ${star}`}
                    >
                      <Star
                        className={`h-6 w-6 ${
                          star <= reviewTarget.rating
                            ? "fill-warning text-warning"
                            : "text-base-300"
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm font-bold">
                    {reviewTarget.rating} / 5
                  </span>
                </div>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs">
                  Komentar (Opsional)
                </legend>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={reviewTarget.comment}
                  onChange={(e) =>
                    setReviewTarget({
                      ...reviewTarget,
                      comment: e.target.value,
                    })
                  }
                  placeholder="Bagaimana kualitas produk ini?"
                  className="textarea textarea-bordered w-full text-sm"
                />
              </fieldset>

              <div className="modal-action">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="btn btn-ghost btn-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingReview}
                  className="btn btn-primary btn-sm"
                >
                  {savingReview ? "Mengirim..." : "Kirim Ulasan"}
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-black/40"
            onClick={() => setReviewTarget(null)}
          />
        </div>
      )}

      <Footer />
    </div>
  );
}
