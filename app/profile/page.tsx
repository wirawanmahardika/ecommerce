"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Heart,
  KeyRound,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  TicketPercent,
  Trash2,
  Truck,
  Upload,
  User,
  X,
  XCircle,
} from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { formatWeight } from "@/src/shared/lib/shipping";
import { formatBankAccountsSummary } from "@/src/shared/lib/store-settings";
import {
  formatCurrency,
  formatDate,
  formatRemainingPaymentTime,
} from "@/src/shared/lib/utils";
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
  emailValidated?: boolean;
  whatsappNumber?: string | null;
  whatsappVerified?: boolean;
  role?: string;
}

interface WishlistItemRow {
  wishlistId: number;
  id: number;
  name: string;
  slug: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  brandName?: string | null;
  categoryName?: string | null;
  variantCount?: number;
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

interface OrderReturnItemRow {
  orderItemId: number;
  productId: number;
  productName: string;
  variantName?: string | null;
  quantity: number;
  unitPrice: number;
  refundSubtotal: number;
}

interface OrderReturnSummary {
  id: number;
  type: "return_refund" | "refund_only";
  reason: string;
  description: string;
  evidenceUrl?: string | null;
  items?: OrderReturnItemRow[] | null;
  refundAmount: number;
  returnCourier?: string | null;
  returnTrackingNumber?: string | null;
  refundBankName?: string | null;
  refundAccountNumber?: string | null;
  refundAccountHolder?: string | null;
  stockRestored?: boolean;
  status: "requested" | "approved" | "rejected" | "refunded";
  adminNote?: string | null;
  createdAt: string;
}

interface OrderRow {
  id: number;
  status: string;
  paymentMethod: "cod" | "transfer" | "qris";
  paymentStatus: "unpaid" | "waiting_verification" | "paid" | "rejected";
  paymentProofUrl?: string | null;
  paymentExpiresAt?: string | null;
  paymentNote?: string | null;
  voucherCode?: string | null;
  discountAmount?: number;
  subtotal?: number;
  shippingFee?: number;
  totalAmount: number;
  shippingAddress: string;
  buyerNote?: string | null;
  shippingServiceLabel?: string | null;
  shippingWeightGrams?: number;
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
    unitPrice?: number;
    totalPrice: number;
    product?: { name: string; imageUrl: string | null } | null;
  }>;
  statusHistory?: OrderStatusHistoryItem[];
  reviews?: OrderReviewSummary[];
  returnRequest?: OrderReturnSummary | null;
}

type MemberTab = "orders" | "wishlist" | "addresses" | "account";
type OrderFilter =
  | "all"
  | "need_payment"
  | "active"
  | "shipping"
  | "completed"
  | "cancelled";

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

const ORDER_STEPS = [
  { key: "pending", label: "Dibuat" },
  { key: "processing", label: "Diproses" },
  { key: "shipped", label: "Dikirim" },
  { key: "delivered", label: "Tiba" },
  { key: "completed", label: "Selesai" },
];

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Menunggu", cls: "badge-warning" },
  processing: { label: "Diproses", cls: "badge-info" },
  shipped: { label: "Dikirim", cls: "badge-primary" },
  delivered: { label: "Sampai Tujuan", cls: "badge-accent" },
  completed: { label: "Selesai", cls: "badge-success" },
  cancelled: { label: "Dibatalkan", cls: "badge-error" },
};

function ProfileMemberContent({
  initialTab,
  promptCompleteWhatsapp = false,
}: {
  initialTab: MemberTab;
  promptCompleteWhatsapp?: boolean;
}) {
  const { settings } = useStoreSettings();
  const [activeTab, setActiveTab] = useState<MemberTab>(initialTab);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [copiedTracking, setCopiedTracking] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItemRow[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [uploadingOrderId, setUploadingOrderId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const [cancelOrderTarget, setCancelOrderTarget] = useState<OrderRow | null>(
    null
  );
  const [cancellingOrder, setCancellingOrder] = useState(false);

  const [returnItemQtyMap, setReturnItemQtyMap] = useState<
    Record<number, number>
  >({});
  const [refundBankName, setRefundBankName] = useState("");
  const [refundAccountNumber, setRefundAccountNumber] = useState("");
  const [refundAccountHolder, setRefundAccountHolder] = useState("");
  const [trackingDraftByOrder, setTrackingDraftByOrder] = useState<
    Record<number, { courier: string; resi: string }>
  >({});
  const [savingReturnTrackingId, setSavingReturnTrackingId] = useState<
    number | null
  >(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

  const [waOtpCode, setWaOtpCode] = useState("");
  const [waOtpSentPhone, setWaOtpSentPhone] = useState<string | null>(null);
  const [waSendingOtp, setWaSendingOtp] = useState(false);
  const [waVerifyingOtp, setWaVerifyingOtp] = useState(false);
  const [waCooldownSec, setWaCooldownSec] = useState(0);
  const [waMsg, setWaMsg] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullname: "",
    username: "",
    email: "",
    whatsappNumber: "",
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
  const [returnTarget, setReturnTarget] = useState<OrderRow | null>(null);
  const [returnType, setReturnType] = useState<"return_refund" | "refund_only">(
    "return_refund"
  );
  const [returnReason, setReturnReason] = useState("Barang rusak / cacat");
  const [returnDescription, setReturnDescription] = useState("");
  const [returnEvidenceUrl, setReturnEvidenceUrl] = useState<string | null>(
    null
  );
  const [uploadingReturnEvidence, setUploadingReturnEvidence] = useState(false);
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnError, setReturnError] = useState<string | null>(null);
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

  useEffect(() => {
    if (waCooldownSec <= 0) return;
    const timer = setInterval(() => {
      setWaCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [waCooldownSec]);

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
      setMsg(`Pesanan #${orderId} telah dikonfirmasi selesai!`);
      loadProfile();
    }
  };

  const handleSelfCancelOrder = async () => {
    if (!cancelOrderTarget) return;
    setCancellingOrder(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/orders/${cancelOrderTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg(json.message ?? "Gagal membatalkan pesanan");
        return;
      }
      setMsg(
        `Pesanan #${cancelOrderTarget.id} berhasil dibatalkan. Stok produk dan kuota voucher dikembalikan.`
      );
      setCancelOrderTarget(null);
      loadProfile();
    } finally {
      setCancellingOrder(false);
    }
  };

  const handleSubmitReturnTracking = async (orderId: number) => {
    const draft = trackingDraftByOrder[orderId];
    const returnCourier = (draft?.courier ?? "JNE").trim();
    const returnTrackingNumber = (draft?.resi ?? "").trim();
    if (returnTrackingNumber.length < 3) {
      setMsg("Masukkan nomor resi pengembalian minimal 3 karakter");
      return;
    }
    setSavingReturnTrackingId(orderId);
    setMsg(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/return`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnCourier, returnTrackingNumber }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg(json.message ?? "Gagal menyimpan nomor resi retur");
        return;
      }
      setMsg(`Nomor resi pengembalian untuk pesanan #${orderId} tersimpan.`);
      loadProfile();
    } finally {
      setSavingReturnTrackingId(null);
    }
  };

  const handleRemoveWishlist = async (productId: number) => {
    const res = await fetch(`/api/wishlist?productId=${productId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setWishlist((prev) => prev.filter((item) => item.id !== productId));
      setMsg("Produk dihapus dari wishlist");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMsg({
        tone: "error",
        text: "Konfirmasi password baru tidak cocok",
      });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/password/change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPasswordMsg({
          tone: "error",
          text: json.message ?? "Gagal mengubah password",
        });
        return;
      }
      setPasswordMsg({
        tone: "success",
        text: "Password berhasil diperbarui!",
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRequestEmailVerification = async () => {
    setSendingVerification(true);
    setDevVerifyUrl(null);
    setMsg(null);
    try {
      const res = await fetch("/api/auth/email/send-verification", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg(json.message ?? "Gagal mengirim tautan verifikasi email");
        return;
      }
      setMsg(json.message ?? "Tautan verifikasi email berhasil dibuat");
      if (json.data?.devActionUrl) {
        setDevVerifyUrl(json.data.devActionUrl);
      }
    } finally {
      setSendingVerification(false);
    }
  };

  const handleSendWhatsAppOtp = async () => {
    const targetPhone = user?.whatsappNumber?.trim();
    if (!targetPhone) {
      openEditProfileModal();
      return;
    }
    setWaSendingOtp(true);
    setWaMsg(null);
    try {
      const res = await fetch("/api/auth/whatsapp/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: targetPhone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWaMsg({
          tone: "error",
          text: json.message ?? "Gagal mengirim kode OTP WhatsApp",
        });
        return;
      }
      const normalized = json.data?.phoneNumber ?? targetPhone;
      setWaOtpSentPhone(normalized);
      setWaOtpCode("");
      setWaCooldownSec(60);
      setWaMsg({
        tone: "success",
        text:
          json.message ??
          "Kode OTP 6 digit berhasil dikirim ke WhatsApp Anda.",
      });
    } catch {
      setWaMsg({
        tone: "error",
        text: "Terjadi kesalahan jaringan saat mengirim OTP WhatsApp",
      });
    } finally {
      setWaSendingOtp(false);
    }
  };

  const handleVerifyWhatsAppOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPhone = waOtpSentPhone || user?.whatsappNumber?.trim();
    if (!targetPhone || !waOtpCode.trim()) return;
    setWaVerifyingOtp(true);
    setWaMsg(null);
    try {
      const res = await fetch("/api/auth/whatsapp/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: targetPhone,
          code: waOtpCode.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWaMsg({
          tone: "error",
          text: json.message ?? "Gagal memverifikasi kode OTP",
        });
        return;
      }
      setWaMsg({
        tone: "success",
        text: "Nomor WhatsApp Anda berhasil diverifikasi!",
      });
      setWaOtpSentPhone(null);
      setWaOtpCode("");
      loadProfile();
    } catch {
      setWaMsg({
        tone: "error",
        text: "Terjadi kesalahan jaringan saat memverifikasi OTP",
      });
    } finally {
      setWaVerifyingOtp(false);
    }
  };

  const handleCopyResi = (resi: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(resi).catch(() => {});
      setCopiedTracking(resi);
      setTimeout(() => setCopiedTracking(null), 1800);
    }
  };

  const openEditProfileModal = () => {
    if (!user) return;
    setProfileError(null);
    setProfileForm({
      fullname: user.fullname,
      username: user.username,
      email: user.email,
      whatsappNumber: user.whatsappNumber ?? "",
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
          whatsappNumber: profileForm.whatsappNumber,
          avatarUrl: profileForm.avatarUrl || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileError(json.message ?? "Gagal memperbarui profil");
        return;
      }
      setUser(json.data);
      setWaOtpSentPhone(null);
      setWaOtpCode("");
      setWaMsg(null);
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

  const openNewAddressModal = () => {
    if (!user) return;
    setEditingAddressId(null);
    setAddrError(null);
    setAddrForm({
      ...EMPTY_ADDRESS,
      recipientName: user.fullname,
      isDefault: addresses.length === 0,
    });
    setAddressModalOpen(true);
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

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === "all") return true;
      if (orderFilter === "need_payment") {
        return (
          o.status === "pending" &&
          o.paymentMethod !== "cod" &&
          (o.paymentStatus === "unpaid" || o.paymentStatus === "rejected")
        );
      }
      if (orderFilter === "active") {
        return o.status === "pending" || o.status === "processing";
      }
      if (orderFilter === "shipping") {
        return o.status === "shipped" || o.status === "delivered";
      }
      if (orderFilter === "completed") return o.status === "completed";
      if (orderFilter === "cancelled") return o.status === "cancelled";
      return true;
    });
  }, [orders, orderFilter]);

  const statusBadge = (status: string) => {
    const info = STATUS_LABELS[status] ?? {
      label: status,
      cls: "badge-ghost",
    };
    return (
      <span className={`badge badge-soft badge-sm font-bold ${info.cls}`}>
        {info.label}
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
        <span className="badge badge-outline badge-xs gap-1 font-semibold">
          <CreditCard className="h-2.5 w-2.5" />
          {methodLabel[method] ?? method}
        </span>
        <span className={`badge badge-soft badge-xs font-bold ${info.cls}`}>
          {info.label}
        </span>
      </>
    );
  };

  const orderFilters: Array<{
    key: OrderFilter;
    label: string;
    badge?: number;
  }> = [
    { key: "all", label: "Semua", badge: orders.length },
    {
      key: "need_payment",
      label: "Perlu Bukti Bayar",
      badge: needPaymentCount > 0 ? needPaymentCount : undefined,
    },
    { key: "active", label: "Diproses" },
    { key: "shipping", label: "Dikirim" },
    { key: "completed", label: "Selesai" },
    { key: "cancelled", label: "Dibatalkan" },
  ];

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
            {/* Editorial Member Header Card */}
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
                    onClick={openEditProfileModal}
                    className="btn btn-sm h-10 rounded-full border-neutral-content/25 bg-neutral-content/10 px-4 font-semibold text-neutral-content hover:bg-neutral-content hover:text-neutral"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Profil
                  </button>
                </div>
              </div>

              {/* Navigation Tabs inside Member Card */}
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

            {/* TAB 1: ORDERS */}
            {activeTab === "orders" && (
              <section className="space-y-4">
                {/* Order Status Sub-filters */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {orderFilters.map((f) => {
                    const active = orderFilter === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setOrderFilter(f.key)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                          active
                            ? "bg-neutral text-neutral-content shadow-2xs"
                            : "border border-base-300 bg-base-100 text-base-content/70 hover:border-primary/40 hover:text-base-content"
                        }`}
                      >
                        <span>{f.label}</span>
                        {f.badge !== undefined && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                              active
                                ? "bg-neutral-content/20 text-neutral-content"
                                : f.key === "need_payment"
                                  ? "bg-warning/20 text-warning"
                                  : "bg-base-200 text-base-content/70"
                            }`}
                          >
                            {f.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 bg-base-100 px-6 py-20 text-center">
                    <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-base-200 text-base-content/30">
                      <ShoppingBag className="h-8 w-8" />
                    </div>
                    <h3 className="text-base font-extrabold">
                      Belum ada pesanan pada kategori ini
                    </h3>
                    <p className="mt-1 max-w-sm text-xs text-base-content/60">
                      Mulai jelajahi koleksi produk terbaru dan buat pesanan
                      pertamamu.
                    </p>
                    <Link
                      href="/toko"
                      className="btn btn-primary btn-sm mt-5 rounded-full px-6 font-bold"
                    >
                      Belanja Sekarang
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredOrders.map((order) => {
                      const currentStepIdx = ORDER_STEPS.findIndex(
                        (s) => s.key === order.status
                      );
                      const isCancelled = order.status === "cancelled";

                      return (
                        <article
                          key={order.id}
                          className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs"
                        >
                          {/* Order Card Header */}
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-200 bg-base-200/40 px-5 py-3.5 sm:px-6">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-lg bg-neutral px-2.5 py-1 font-mono text-xs font-extrabold text-neutral-content">
                                #{order.id}
                              </span>
                              {statusBadge(order.status)}
                              {paymentBadge(
                                order.paymentMethod,
                                order.paymentStatus
                              )}
                              {order.voucherCode && (
                                <span className="badge badge-soft badge-success badge-xs gap-1 font-mono font-bold">
                                  <TicketPercent className="h-3 w-3" />
                                  {order.voucherCode} (&minus;
                                  {formatCurrency(order.discountAmount ?? 0)})
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-medium text-base-content/55">
                              {formatDate(order.createdAt)}
                            </span>
                          </div>

                          <div className="space-y-4 p-5 sm:p-6">
                            {/* Visual Progress Stepper */}
                            {isCancelled ? (
                              <div className="flex items-center gap-2.5 rounded-2xl border border-error/25 bg-error/8 px-4 py-2.5 text-xs font-semibold text-error">
                                <XCircle className="h-4 w-4 shrink-0" />
                                <span>
                                  Pesanan ini telah dibatalkan. Stok produk dan
                                  kuota voucher telah dikembalikan.
                                </span>
                              </div>
                            ) : (
                              <div className="grid grid-cols-5 gap-1.5 rounded-2xl bg-base-200/55 p-3">
                                {ORDER_STEPS.map((step, idx) => {
                                  const done = idx <= currentStepIdx;
                                  return (
                                    <div
                                      key={step.key}
                                      className="flex flex-col items-center gap-1.5 text-center"
                                    >
                                      <div className="flex w-full items-center">
                                        <div
                                          className={`h-1 flex-1 rounded-full ${
                                            idx === 0
                                              ? "bg-transparent"
                                              : done
                                                ? "bg-primary"
                                                : "bg-base-300"
                                          }`}
                                        />
                                        <span
                                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold transition ${
                                            done
                                              ? "bg-primary text-primary-content shadow-2xs"
                                              : "bg-base-300 text-base-content/45"
                                          }`}
                                        >
                                          {done ? (
                                            <Check className="h-3.5 w-3.5" />
                                          ) : (
                                            idx + 1
                                          )}
                                        </span>
                                        <div
                                          className={`h-1 flex-1 rounded-full ${
                                            idx === ORDER_STEPS.length - 1
                                              ? "bg-transparent"
                                              : idx < currentStepIdx
                                                ? "bg-primary"
                                                : "bg-base-300"
                                          }`}
                                        />
                                      </div>
                                      <span
                                        className={`text-[11px] font-bold ${
                                          done
                                            ? "text-base-content"
                                            : "text-base-content/45"
                                        }`}
                                      >
                                        {step.label}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Order Line Items with Thumbnails */}
                            <div className="divide-y divide-base-200">
                              {order.items.map((item) => {
                                const existingReview = order.reviews?.find(
                                  (r) => r.productId === item.productId
                                );
                                const displayName =
                                  item.productName ||
                                  item.product?.name ||
                                  "Produk";
                                const thumb = item.product?.imageUrl;

                                return (
                                  <div
                                    key={item.id}
                                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-base-200 bg-base-200/70 p-1.5">
                                        {thumb ? (
                                          <img
                                            src={thumb}
                                            alt={displayName}
                                            className="max-h-full max-w-full object-contain"
                                          />
                                        ) : (
                                          <Package className="h-5 w-5 text-base-content/30" />
                                        )}
                                      </div>
                                      <div>
                                        <p className="text-sm font-bold text-base-content">
                                          {displayName}
                                        </p>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-base-content/60">
                                          {item.variantName && (
                                            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                                              {item.variantName}
                                            </span>
                                          )}
                                          <span className="font-semibold">
                                            &times; {item.quantity}
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-3">
                                      {order.status === "completed" && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setReviewTarget({
                                              orderId: order.id,
                                              productId: item.productId,
                                              productName: displayName,
                                              rating:
                                                existingReview?.rating ?? 5,
                                              comment:
                                                existingReview?.comment ?? "",
                                            })
                                          }
                                          className={`btn btn-xs h-8 gap-1 rounded-full px-3 font-bold ${
                                            existingReview
                                              ? "btn-ghost bg-warning/10 text-warning"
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
                                      <span className="text-sm font-extrabold tabular-nums">
                                        {formatCurrency(item.totalPrice)}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Actionable Payment Proof Callout for Transfer / QRIS */}
                            {(order.paymentMethod === "transfer" ||
                              order.paymentMethod === "qris") &&
                              (() => {
                                const showDeadline =
                                  order.status === "pending" &&
                                  (order.paymentStatus === "unpaid" ||
                                    order.paymentStatus === "rejected") &&
                                  Boolean(order.paymentExpiresAt);
                                const remaining =
                                  showDeadline && order.paymentExpiresAt
                                    ? formatRemainingPaymentTime(
                                        order.paymentExpiresAt,
                                        nowMs
                                      )
                                    : null;

                                return (
                                  <div
                                    className={`rounded-2xl border p-4 text-xs ${
                                      order.paymentStatus === "rejected" ||
                                      remaining?.expired
                                        ? "border-error/35 bg-error/8"
                                        : order.paymentStatus === "unpaid" &&
                                            order.status === "pending"
                                          ? "border-warning/35 bg-warning/8"
                                          : "border-base-200 bg-base-200/45"
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                      <div className="space-y-1">
                                        <p className="font-extrabold text-base-content">
                                          {order.paymentMethod === "transfer"
                                            ? `Transfer Bank (${formatBankAccountsSummary(settings.bankAccounts)})`
                                            : `QRIS ${settings.qrisMerchantName || settings.storeName}`}
                                        </p>
                                        {order.paymentStatus === "unpaid" &&
                                          order.status === "pending" && (
                                            <p className="text-base-content/70">
                                              Unggah bukti pembayaran sebesar{" "}
                                              <strong className="tabular-nums">
                                                {formatCurrency(
                                                  order.totalAmount
                                                )}
                                              </strong>{" "}
                                              agar pesanan segera diproses
                                              admin.
                                            </p>
                                          )}
                                        {remaining && order.paymentExpiresAt && (
                                          <p
                                            className={`flex items-center gap-1.5 font-semibold ${
                                              remaining.expired ||
                                              remaining.isUrgent
                                                ? "text-error"
                                                : "text-warning"
                                            }`}
                                          >
                                            <Clock className="h-3.5 w-3.5 shrink-0" />
                                            {remaining.expired ? (
                                              <span>
                                                Batas waktu pembayaran telah
                                                berakhir. Pesanan akan
                                                dibatalkan otomatis.
                                              </span>
                                            ) : (
                                              <span>
                                                Batas bayar:{" "}
                                                {formatDate(
                                                  order.paymentExpiresAt
                                                )}{" "}
                                                ({remaining.label})
                                              </span>
                                            )}
                                          </p>
                                        )}
                                        {order.paymentStatus === "rejected" &&
                                          order.paymentNote && (
                                            <p className="flex items-center gap-1.5 font-bold text-error">
                                              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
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
                                            className="btn btn-ghost btn-xs h-8 gap-1 rounded-full border border-base-300 bg-base-100 px-3"
                                          >
                                            <ExternalLink className="h-3 w-3" />
                                            Lihat Bukti
                                          </a>
                                        )}

                                        {order.status === "pending" &&
                                          (order.paymentStatus === "unpaid" ||
                                            order.paymentStatus ===
                                              "rejected") &&
                                          (remaining?.expired ? (
                                            <button
                                              type="button"
                                              onClick={() => loadProfile()}
                                              className="btn btn-outline btn-error btn-xs h-8 rounded-full px-4 font-bold"
                                            >
                                              Muat Ulang Status
                                            </button>
                                          ) : (
                                            <label className="btn btn-primary btn-xs h-8 cursor-pointer gap-1.5 rounded-full px-4 font-bold">
                                              <Upload className="h-3.5 w-3.5" />
                                              {uploadingOrderId === order.id
                                                ? "Mengunggah..."
                                                : order.paymentStatus ===
                                                    "rejected"
                                                  ? "Unggah Ulang Bukti"
                                                  : "Upload Bukti Bayar"}
                                              <input
                                                type="file"
                                                accept="image/*"
                                                disabled={
                                                  uploadingOrderId === order.id
                                                }
                                                className="hidden"
                                                onChange={(e) => {
                                                  const file =
                                                    e.target.files?.[0];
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
                                          ))}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })()}

                            {/* Courier & Copyable Tracking Number */}
                            {(order.courier ||
                              order.trackingNumber ||
                              order.shippingServiceLabel) && (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-primary/6 px-4 py-2.5 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Truck className="h-4 w-4 text-primary" />
                                  {order.shippingServiceLabel && (
                                    <span className="font-bold text-base-content">
                                      {order.shippingServiceLabel}
                                      {order.shippingWeightGrams
                                        ? ` (${formatWeight(order.shippingWeightGrams)})`
                                        : ""}
                                    </span>
                                  )}
                                  {(order.courier || order.trackingNumber) && (
                                    <>
                                      {order.shippingServiceLabel && (
                                        <span className="text-base-content/30">
                                          &bull;
                                        </span>
                                      )}
                                      <span className="text-base-content/70">
                                        Ekspedisi:
                                      </span>
                                      <span className="font-extrabold">
                                        {order.courier || "-"}
                                      </span>
                                    </>
                                  )}
                                  {order.trackingNumber && (
                                    <>
                                      <span className="text-base-content/30">
                                        &bull;
                                      </span>
                                      <span className="text-base-content/70">
                                        Resi:
                                      </span>
                                      <span className="font-mono font-extrabold text-primary">
                                        {order.trackingNumber}
                                      </span>
                                    </>
                                  )}
                                </div>

                                {order.trackingNumber && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyResi(order.trackingNumber!)
                                    }
                                    className="btn btn-ghost btn-xs gap-1 rounded-full bg-base-100"
                                  >
                                    {copiedTracking === order.trackingNumber ? (
                                      <>
                                        <Check className="h-3 w-3 text-success" />
                                        Resi Tersalin
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" />
                                        Salin Resi
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Status History Accordion */}
                            {order.returnRequest && (
                              <div
                                className={`rounded-2xl border p-4 text-xs ${
                                  order.returnRequest.status === "rejected"
                                    ? "border-error/35 bg-error/8"
                                    : order.returnRequest.status === "refunded"
                                      ? "border-success/35 bg-success/8"
                                      : order.returnRequest.status ===
                                          "approved"
                                        ? "border-info/35 bg-info/8"
                                        : "border-warning/35 bg-warning/8"
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 font-extrabold text-base-content">
                                    <RotateCcw className="h-3.5 w-3.5 text-primary" />
                                    <span>
                                      {order.returnRequest.type ===
                                      "return_refund"
                                        ? "Pengajuan Retur & Refund"
                                        : "Pengajuan Refund Dana"}
                                    </span>
                                  </div>
                                  <span
                                    className={`badge badge-sm font-bold ${
                                      order.returnRequest.status === "refunded"
                                        ? "badge-success"
                                        : order.returnRequest.status ===
                                            "approved"
                                          ? "badge-info"
                                          : order.returnRequest.status ===
                                              "rejected"
                                            ? "badge-error"
                                            : "badge-warning"
                                    }`}
                                  >
                                    {order.returnRequest.status === "requested"
                                      ? "Menunggu Tinjauan"
                                      : order.returnRequest.status ===
                                          "approved"
                                        ? "Disetujui"
                                        : order.returnRequest.status ===
                                            "refunded"
                                          ? "Dana Dikembalikan"
                                          : "Ditolak"}
                                  </span>
                                </div>
                                <p className="mt-1.5 font-semibold text-base-content/85">
                                  Alasan: {order.returnRequest.reason}
                                </p>
                                <p className="mt-0.5 text-base-content/70">
                                  {order.returnRequest.description}
                                </p>
                                {order.returnRequest.items &&
                                  order.returnRequest.items.length > 0 && (
                                    <div className="mt-2 rounded-xl bg-base-100/70 p-2.5 space-y-1">
                                      <p className="text-[11px] font-bold text-base-content/70">
                                        Item Diajukan Retur (Estimasi Refund:{" "}
                                        <span className="text-primary">
                                          {formatCurrency(
                                            order.returnRequest.refundAmount
                                          )}
                                        </span>
                                        ):
                                      </p>
                                      {order.returnRequest.items.map((ri) => (
                                        <p
                                          key={ri.orderItemId}
                                          className="text-[11px] text-base-content/75"
                                        >
                                          • {ri.productName}
                                          {ri.variantName
                                            ? ` (${ri.variantName})`
                                            : ""}{" "}
                                          &times; {ri.quantity}
                                        </p>
                                      ))}
                                    </div>
                                  )}
                                {order.returnRequest.refundBankName && (
                                  <p className="mt-1.5 text-base-content/80">
                                    Rekening Refund:{" "}
                                    <strong>
                                      {order.returnRequest.refundBankName} -{" "}
                                      {order.returnRequest.refundAccountNumber}
                                      {order.returnRequest.refundAccountHolder
                                        ? ` a.n. ${order.returnRequest.refundAccountHolder}`
                                        : ""}
                                    </strong>
                                  </p>
                                )}
                                {order.returnRequest.returnTrackingNumber && (
                                  <p className="mt-1.5 text-base-content/85">
                                    Resi Pengembalian:{" "}
                                    <strong>
                                      {order.returnRequest.returnCourier} •{" "}
                                      {order.returnRequest.returnTrackingNumber}
                                    </strong>
                                  </p>
                                )}
                                {order.returnRequest.adminNote && (
                                  <p className="mt-1.5 font-semibold text-base-content/85">
                                    Catatan Toko: {order.returnRequest.adminNote}
                                  </p>
                                )}
                                {order.returnRequest.type === "return_refund" &&
                                  order.returnRequest.status === "approved" && (
                                    <div className="mt-3 space-y-2 rounded-xl border border-info/30 bg-base-100 p-3">
                                      <p className="font-bold text-info">
                                        Kirim balik barang retur &amp; masukkan
                                        nomor resi:
                                      </p>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <select
                                          value={
                                            trackingDraftByOrder[order.id]
                                              ?.courier ??
                                            order.returnRequest.returnCourier ??
                                            "JNE"
                                          }
                                          onChange={(e) =>
                                            setTrackingDraftByOrder((prev) => ({
                                              ...prev,
                                              [order.id]: {
                                                courier: e.target.value,
                                                resi:
                                                  prev[order.id]?.resi ??
                                                  order.returnRequest
                                                    ?.returnTrackingNumber ??
                                                  "",
                                              },
                                            }))
                                          }
                                          className="select select-bordered select-xs"
                                        >
                                          <option value="JNE">JNE</option>
                                          <option value="J&T Express">
                                            J&amp;T Express
                                          </option>
                                          <option value="SiCepat">
                                            SiCepat
                                          </option>
                                          <option value="AnterAja">
                                            AnterAja
                                          </option>
                                          <option value="Pos Indonesia">
                                            Pos Indonesia
                                          </option>
                                        </select>
                                        <input
                                          type="text"
                                          value={
                                            trackingDraftByOrder[order.id]
                                              ?.resi ??
                                            order.returnRequest
                                              .returnTrackingNumber ??
                                            ""
                                          }
                                          onChange={(e) =>
                                            setTrackingDraftByOrder((prev) => ({
                                              ...prev,
                                              [order.id]: {
                                                courier:
                                                  prev[order.id]?.courier ??
                                                  order.returnRequest
                                                    ?.returnCourier ??
                                                  "JNE",
                                                resi: e.target.value,
                                              },
                                            }))
                                          }
                                          placeholder="Nomor resi pengembalian..."
                                          className="input input-bordered input-xs flex-1 font-mono"
                                        />
                                        <button
                                          type="button"
                                          disabled={
                                            savingReturnTrackingId === order.id
                                          }
                                          onClick={() =>
                                            handleSubmitReturnTracking(order.id)
                                          }
                                          className="btn btn-info btn-xs font-bold"
                                        >
                                          {savingReturnTrackingId === order.id
                                            ? "Menyimpan..."
                                            : "Simpan Resi"}
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                {order.returnRequest.evidenceUrl && (
                                  <a
                                    href={order.returnRequest.evidenceUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="link link-primary mt-2 inline-flex items-center gap-1 font-semibold"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    Lihat Foto Bukti
                                  </a>
                                )}
                              </div>
                            )}

                            {order.statusHistory &&
                              order.statusHistory.length > 0 && (
                                <details className="rounded-2xl bg-base-200/50 px-4 py-2.5 text-xs">
                                  <summary className="flex cursor-pointer items-center gap-1.5 font-bold text-base-content/75">
                                    <Clock className="h-3.5 w-3.5 text-primary" />
                                    Log Riwayat Pesanan (
                                    {order.statusHistory.length})
                                  </summary>
                                  <ol className="mt-3 space-y-2.5 border-l-2 border-primary/30 pl-3.5">
                                    {order.statusHistory.map((h) => (
                                      <li key={h.id} className="space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="font-bold capitalize text-base-content">
                                            {STATUS_LABELS[h.status]?.label ??
                                              h.status}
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

                            {order.buyerNote && (
                              <div className="rounded-2xl border border-base-200 bg-base-200/40 px-4 py-2.5 text-xs text-base-content/75">
                                <span className="font-bold text-base-content">
                                  Catatan Pembeli:
                                </span>{" "}
                                {order.buyerNote}
                              </div>
                            )}

                            {/* Order Card Footer */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-200 pt-3.5">
                              <p className="flex max-w-xl items-start gap-1.5 text-xs text-base-content/60">
                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                <span>{order.shippingAddress}</span>
                              </p>

                              <div className="ml-auto flex flex-wrap items-center gap-3">
                                <div className="text-right">
                                  <span className="block text-[10px] font-bold uppercase tracking-wider text-base-content/50">
                                    Total Pesanan
                                  </span>
                                  <span className="text-base font-extrabold text-primary tabular-nums">
                                    {formatCurrency(order.totalAmount)}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <Link
                                    href={`/orders/${order.id}/invoice`}
                                    target="_blank"
                                    className="btn btn-ghost btn-sm gap-1.5 rounded-full border border-base-300 px-3 font-bold"
                                  >
                                    <FileText className="h-3.5 w-3.5" />
                                    Invoice
                                  </Link>

                                  {order.status === "pending" &&
                                    (order.paymentMethod === "cod" ||
                                      order.paymentStatus === "unpaid" ||
                                      order.paymentStatus === "rejected") && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setCancelOrderTarget(order)
                                        }
                                        className="btn btn-outline btn-error btn-sm gap-1.5 rounded-full px-3.5 font-bold"
                                      >
                                        <XCircle className="h-3.5 w-3.5" />
                                        Batalkan
                                      </button>
                                    )}

                                  {(order.status === "delivered" ||
                                    order.status === "completed") &&
                                    !order.returnRequest && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReturnTarget(order);
                                          setReturnType("return_refund");
                                          setReturnReason(
                                            "Barang rusak / cacat"
                                          );
                                          setReturnDescription("");
                                          setReturnEvidenceUrl(null);
                                          setReturnError(null);
                                          setRefundBankName("");
                                          setRefundAccountNumber("");
                                          setRefundAccountHolder(
                                            user?.fullname ?? ""
                                          );
                                          const initMap: Record<number, number> =
                                            {};
                                          for (const it of order.items) {
                                            initMap[it.id] = it.quantity;
                                          }
                                          setReturnItemQtyMap(initMap);
                                        }}
                                        className="btn btn-outline btn-sm gap-1.5 rounded-full border-base-300 px-3.5 font-bold"
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Ajukan Retur
                                      </button>
                                    )}

                                  {order.status === "delivered" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleConfirmDelivered(order.id)
                                      }
                                      className="btn btn-success btn-sm gap-1.5 rounded-full px-4 font-bold text-success-content shadow-xs"
                                    >
                                      <CheckCircle2 className="h-4 w-4" />
                                      Pesanan Diterima
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 1.5: WISHLIST */}
            {activeTab === "wishlist" && (
              <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold">
                      Wishlist Produk Tersimpan
                    </h2>
                    <p className="text-xs text-base-content/60">
                      Produk favorit yang Anda simpan untuk dibeli nanti
                    </p>
                  </div>
                  <Link
                    href="/toko"
                    className="btn btn-outline btn-sm rounded-full border-base-300 px-4 font-bold"
                  >
                    Jelajahi Katalog
                  </Link>
                </div>

                {wishlist.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-base-300 py-16 text-center">
                    <Heart className="mb-2 h-9 w-9 text-base-content/25" />
                    <p className="text-sm font-bold">
                      Belum ada produk di wishlist
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-base-content/60">
                      Klik ikon hati pada produk di katalog untuk menyimpannya di
                      sini.
                    </p>
                    <Link
                      href="/toko"
                      className="btn btn-primary btn-sm mt-4 rounded-full px-5 font-bold"
                    >
                      Mulai Belanja
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {wishlist.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3.5 rounded-2xl border border-base-300 p-3.5 transition hover:border-primary/40"
                      >
                        <Link
                          href={`/toko/${item.slug || item.id}`}
                          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-base-200 bg-base-200/70 p-2"
                        >
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <Package className="h-7 w-7 text-base-content/25" />
                          )}
                        </Link>
                        <div className="min-w-0 flex-1 space-y-1">
                          <Link
                            href={`/toko/${item.slug || item.id}`}
                            className="line-clamp-2 text-sm font-bold hover:text-primary"
                          >
                            {item.name}
                          </Link>
                          <p className="text-sm font-extrabold text-primary tabular-nums">
                            {formatCurrency(item.price)}
                          </p>
                          <div className="flex items-center gap-2 pt-0.5">
                            <Link
                              href={`/toko/${item.slug || item.id}`}
                              className="btn btn-primary btn-xs rounded-full font-bold"
                            >
                              Lihat Produk
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleRemoveWishlist(item.id)}
                              className="btn btn-ghost btn-xs rounded-full text-error"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: ADDRESS BOOK */}
            {activeTab === "addresses" && (
              <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold">
                      Buku Alamat Pengiriman
                    </h2>
                    <p className="text-xs text-base-content/60">
                      Kelola alamat rumah, kantor, atau tujuan pengiriman
                      checkout Anda
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openNewAddressModal}
                    className="btn btn-primary btn-sm rounded-full px-4 font-bold"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Alamat Baru
                  </button>
                </div>

                {addresses.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-base-300 py-16 text-center">
                    <MapPin className="mb-2 h-9 w-9 text-base-content/25" />
                    <p className="text-sm font-bold">
                      Belum ada alamat tersimpan
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-base-content/60">
                      Simpan alamat utama Anda agar tidak perlu mengetik ulang
                      saat checkout.
                    </p>
                    <button
                      type="button"
                      onClick={openNewAddressModal}
                      className="btn btn-primary btn-sm mt-4 rounded-full px-5"
                    >
                      + Tambah Alamat Pertama
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                          addr.isDefault
                            ? "border-primary/50 bg-primary/5 shadow-2xs"
                            : "border-base-300 bg-base-100 hover:border-primary/35"
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-base font-extrabold">
                                {addr.label}
                              </span>
                              {addr.isDefault && (
                                <span className="badge badge-soft badge-primary badge-xs font-bold">
                                  Alamat Utama
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              {!addr.isDefault && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSetDefaultAddress(addr.id)
                                  }
                                  className="btn btn-ghost btn-xs rounded-lg"
                                  title="Jadikan alamat utama"
                                >
                                  <Star className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditAddressModal(addr)}
                                className="btn btn-ghost btn-xs rounded-lg text-primary"
                                title="Edit alamat"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAddress(addr.id)}
                                className="btn btn-ghost btn-xs rounded-lg text-error"
                                title="Hapus alamat"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <p className="text-sm font-bold text-base-content/90">
                            {addr.recipientName} &bull; {addr.phone}
                          </p>
                          <p className="text-xs leading-relaxed text-base-content/70">
                            {formatAddressDisplay(addr)}
                          </p>
                        </div>

                        {addr.mapsUrl && (
                          <a
                            href={addr.mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            Buka Lokasi di Google Maps
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 3: ACCOUNT DETAILS */}
            {activeTab === "account" && (
              <div className="space-y-6">
                <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-4">
                    <div>
                      <h2 className="text-lg font-extrabold">Informasi Akun</h2>
                      <p className="text-xs text-base-content/60">
                        Identitas profil yang digunakan untuk pemesanan dan
                        ulasan produk
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openEditProfileModal}
                      className="btn btn-primary btn-sm rounded-full px-4 font-bold"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Ubah Data Profil
                    </button>
                  </div>

                  {(!user.whatsappNumber || promptCompleteWhatsapp) &&
                    !user.whatsappNumber && (
                      <div
                        role="alert"
                        className="alert alert-warning alert-soft mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl text-xs font-semibold"
                      >
                        <div className="flex items-center gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>
                            Nomor WhatsApp Anda belum diisi. Lengkapi nomor
                            WhatsApp untuk keamanan akun dan verifikasi OTP.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={openEditProfileModal}
                          className="btn btn-warning btn-xs rounded-full font-bold"
                        >
                          Tambah WhatsApp
                        </button>
                      </div>
                    )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl bg-base-200/60 p-4">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                        Nama Lengkap
                      </span>
                      <p className="mt-1 text-sm font-extrabold">
                        {user.fullname}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-base-200/60 p-4">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                        Username
                      </span>
                      <p className="mt-1 text-sm font-extrabold">
                        @{user.username}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-base-200/60 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                          Alamat Email
                        </span>
                        <span
                          className={`badge badge-xs font-bold ${
                            user.emailValidated
                              ? "badge-soft badge-success"
                              : "badge-soft badge-warning"
                          }`}
                        >
                          {user.emailValidated
                            ? "Terverifikasi"
                            : "Belum Verifikasi"}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 truncate text-sm font-extrabold">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="truncate">{user.email}</span>
                      </p>
                      {!user.emailValidated && (
                        <div className="mt-2.5 space-y-1.5">
                          <button
                            type="button"
                            disabled={sendingVerification}
                            onClick={handleRequestEmailVerification}
                            className="btn btn-outline btn-primary btn-xs rounded-full font-bold"
                          >
                            {sendingVerification
                              ? "Mengirim..."
                              : "Verifikasi Email"}
                          </button>
                          {devVerifyUrl && (
                            <p className="text-[11px]">
                              <Link
                                href={devVerifyUrl}
                                className="link link-primary font-bold"
                              >
                                Buka tautan verifikasi (Dev) &rarr;
                              </Link>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="rounded-2xl bg-base-200/60 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                          Nomor WhatsApp
                        </span>
                        <span
                          className={`badge badge-xs font-bold ${
                            user.whatsappVerified
                              ? "badge-soft badge-success"
                              : "badge-soft badge-warning"
                          }`}
                        >
                          {user.whatsappVerified
                            ? "Terverifikasi"
                            : "Belum Verifikasi"}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 truncate text-sm font-extrabold">
                        <MessageCircle className="h-3.5 w-3.5 shrink-0 text-success" />
                        <span className="truncate">
                          {user.whatsappNumber
                            ? `+${user.whatsappNumber}`
                            : "Belum diisi"}
                        </span>
                      </p>
                      {!user.whatsappVerified && (
                        <div className="mt-2.5">
                          {user.whatsappNumber ? (
                            <button
                              type="button"
                              disabled={waSendingOtp || waCooldownSec > 0}
                              onClick={handleSendWhatsAppOtp}
                              className="btn btn-outline btn-success btn-xs rounded-full font-bold"
                            >
                              {waSendingOtp
                                ? "Mengirim OTP..."
                                : waCooldownSec > 0
                                  ? `Kirim Ulang (${waCooldownSec}d)`
                                  : waOtpSentPhone
                                    ? "Kirim Ulang OTP"
                                    : "Verifikasi WhatsApp"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={openEditProfileModal}
                              className="btn btn-outline btn-warning btn-xs rounded-full font-bold"
                            >
                              Tambah WhatsApp
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {(waMsg || waOtpSentPhone) && (
                    <div className="mt-4 space-y-3">
                      {waMsg && (
                        <div
                          className={`alert alert-soft rounded-2xl text-xs font-semibold ${
                            waMsg.tone === "success"
                              ? "alert-success"
                              : "alert-error"
                          }`}
                        >
                          <span>{waMsg.text}</span>
                        </div>
                      )}

                      {waOtpSentPhone && !user.whatsappVerified && (
                        <form
                          onSubmit={handleVerifyWhatsAppOtp}
                          className="rounded-2xl border border-success/30 bg-success/5 p-4"
                        >
                          <p className="mb-3 text-xs font-semibold text-base-content/80">
                            Masukkan 6 digit kode OTP yang dikirim ke WhatsApp{" "}
                            <span className="font-mono font-bold">
                              +{waOtpSentPhone}
                            </span>
                            :
                          </p>
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="\d{6}"
                              maxLength={6}
                              required
                              value={waOtpCode}
                              onChange={(e) =>
                                setWaOtpCode(
                                  e.target.value.replace(/\D/g, "").slice(0, 6)
                                )
                              }
                              placeholder="6 digit kode OTP"
                              className="input input-bordered input-sm w-full max-w-xs rounded-xl font-mono text-base tracking-[0.3em]"
                            />
                            <button
                              type="submit"
                              disabled={
                                waVerifyingOtp || waOtpCode.length !== 6
                              }
                              className="btn btn-success btn-sm rounded-full px-5 font-bold"
                            >
                              {waVerifyingOtp
                                ? "Memverifikasi..."
                                : "Verifikasi OTP"}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </section>

                <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8">
                  <div className="mb-5 flex items-center gap-2.5 border-b border-base-200 pb-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <KeyRound className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold">Ubah Password</h2>
                      <p className="text-xs text-base-content/60">
                        Gunakan password kuat minimal 8 karakter dengan huruf
                        besar dan angka
                      </p>
                    </div>
                  </div>

                  {passwordMsg && (
                    <div
                      className={`alert alert-soft mb-4 rounded-2xl text-xs font-semibold ${
                        passwordMsg.tone === "success"
                          ? "alert-success"
                          : "alert-error"
                      }`}
                    >
                      <span>{passwordMsg.text}</span>
                    </div>
                  )}

                  <form
                    onSubmit={handleChangePassword}
                    className="grid grid-cols-1 gap-4 sm:grid-cols-3"
                  >
                    <fieldset className="fieldset">
                      <legend className="fieldset-legend text-xs font-bold">
                        Password Saat Ini
                      </legend>
                      <input
                        type="password"
                        required
                        value={passwordForm.currentPassword}
                        onChange={(e) =>
                          setPasswordForm({
                            ...passwordForm,
                            currentPassword: e.target.value,
                          })
                        }
                        placeholder="••••••••"
                        className="input input-bordered input-sm w-full rounded-xl"
                      />
                    </fieldset>
                    <fieldset className="fieldset">
                      <legend className="fieldset-legend text-xs font-bold">
                        Password Baru
                      </legend>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm({
                            ...passwordForm,
                            newPassword: e.target.value,
                          })
                        }
                        placeholder="Min 8 karakter, A-Z & 0-9"
                        className="input input-bordered input-sm w-full rounded-xl"
                      />
                    </fieldset>
                    <fieldset className="fieldset">
                      <legend className="fieldset-legend text-xs font-bold">
                        Konfirmasi Password Baru
                      </legend>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={passwordForm.confirmPassword}
                        onChange={(e) =>
                          setPasswordForm({
                            ...passwordForm,
                            confirmPassword: e.target.value,
                          })
                        }
                        placeholder="Ketik ulang password baru"
                        className="input input-bordered input-sm w-full rounded-xl"
                      />
                    </fieldset>
                    <div className="sm:col-span-3">
                      <button
                        type="submit"
                        disabled={savingPassword}
                        className="btn btn-primary btn-sm rounded-full px-5 font-bold"
                      >
                        {savingPassword ? "Menyimpan..." : "Simpan Password Baru"}
                      </button>
                    </div>
                  </form>
                </section>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Edit Profile Modal */}
      {profileModalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md rounded-3xl">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-extrabold">Edit Profil</h3>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="btn btn-ghost btn-circle btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
              {profileError && (
                <div
                  role="alert"
                  className="alert alert-error alert-soft rounded-2xl py-2 text-xs font-semibold"
                >
                  <span>{profileError}</span>
                </div>
              )}

              <div className="flex items-center gap-4 pb-1">
                {profileForm.avatarUrl ? (
                  <img
                    src={profileForm.avatarUrl}
                    alt={profileForm.fullname || "Avatar"}
                    className="h-16 w-16 rounded-2xl border border-base-300 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <User className="h-7 w-7" />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <label className="btn btn-outline btn-xs h-8 cursor-pointer gap-1.5 rounded-full px-3">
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
                        setProfileForm((prev) => ({
                          ...prev,
                          avatarUrl: null,
                        }))
                      }
                      className="btn btn-ghost btn-xs rounded-full text-error"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Nama Lengkap
                </legend>
                <input
                  type="text"
                  required
                  value={profileForm.fullname}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      fullname: e.target.value,
                    })
                  }
                  className="input input-bordered w-full rounded-xl"
                />
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Username
                </legend>
                <input
                  type="text"
                  required
                  value={profileForm.username}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      username: e.target.value,
                    })
                  }
                  className="input input-bordered w-full rounded-xl"
                />
                <p className="label text-xs text-base-content/50">
                  Minimal 4 karakter (huruf, angka, atau underscore).
                </p>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Email
                </legend>
                <input
                  type="email"
                  required
                  value={profileForm.email}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, email: e.target.value })
                  }
                  className="input input-bordered w-full rounded-xl"
                />
                <p className="label text-xs text-base-content/50">
                  Mengubah email akan memerlukan verifikasi ulang.
                </p>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Nomor WhatsApp
                </legend>
                <input
                  type="tel"
                  required
                  value={profileForm.whatsappNumber}
                  onChange={(e) =>
                    setProfileForm({
                      ...profileForm,
                      whatsappNumber: e.target.value,
                    })
                  }
                  placeholder="081234567890 atau 6281234567890"
                  className="input input-bordered w-full rounded-xl"
                />
                <p className="label text-xs text-base-content/50">
                  Mengubah nomor WhatsApp akan memerlukan verifikasi OTP ulang.
                </p>
              </fieldset>

              <div className="modal-action">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="btn btn-ghost btn-sm rounded-full"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProfile || uploadingAvatar}
                  className="btn btn-primary btn-sm rounded-full px-5 font-bold"
                >
                  {savingProfile ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
            onClick={() => setProfileModalOpen(false)}
          />
        </div>
      )}

      {/* Add / Edit Address Modal */}
      {addressModalOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-lg rounded-3xl">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-lg font-extrabold">
                {editingAddressId !== null
                  ? "Edit Alamat"
                  : "Tambah Alamat Baru"}
              </h3>
              <button
                type="button"
                onClick={closeAddressModal}
                className="btn btn-ghost btn-circle btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="mt-4 space-y-3">
              {addrError && (
                <div
                  role="alert"
                  className="alert alert-error alert-soft rounded-2xl py-2 text-xs font-semibold"
                >
                  <span>{addrError}</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs font-bold">
                    Label Alamat
                  </legend>
                  <input
                    type="text"
                    required
                    value={addrForm.label}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, label: e.target.value })
                    }
                    placeholder="Rumah / Kantor"
                    className="input input-bordered input-sm w-full rounded-xl"
                  />
                </fieldset>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs font-bold">
                    No. Telepon
                  </legend>
                  <input
                    type="text"
                    required
                    value={addrForm.phone}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, phone: e.target.value })
                    }
                    placeholder="08123456789"
                    className="input input-bordered input-sm w-full rounded-xl"
                  />
                </fieldset>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Nama Penerima
                </legend>
                <input
                  type="text"
                  required
                  value={addrForm.recipientName}
                  onChange={(e) =>
                    setAddrForm({
                      ...addrForm,
                      recipientName: e.target.value,
                    })
                  }
                  className="input input-bordered input-sm w-full rounded-xl"
                />
              </fieldset>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs font-bold">
                    Provinsi
                  </legend>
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
                    className="select select-bordered select-sm w-full rounded-xl"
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
                  <legend className="fieldset-legend text-xs font-bold">
                    Kota/Kabupaten
                  </legend>
                  <select
                    required
                    disabled={!addrForm.province}
                    value={addrForm.city}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, city: e.target.value })
                    }
                    className="select select-bordered select-sm w-full rounded-xl"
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
                  <legend className="fieldset-legend text-xs font-bold">
                    Kecamatan
                  </legend>
                  <input
                    type="text"
                    required
                    value={addrForm.district}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, district: e.target.value })
                    }
                    placeholder="Kebayoran Baru"
                    className="input input-bordered input-sm w-full rounded-xl"
                  />
                </fieldset>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs font-bold">
                    Kode Pos
                  </legend>
                  <input
                    type="text"
                    required
                    value={addrForm.postalCode}
                    onChange={(e) =>
                      setAddrForm({ ...addrForm, postalCode: e.target.value })
                    }
                    placeholder="12190"
                    className="input input-bordered input-sm w-full rounded-xl"
                  />
                </fieldset>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Alamat Lengkap &amp; Patokan
                </legend>
                <textarea
                  rows={2}
                  required
                  value={addrForm.addressLine}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, addressLine: e.target.value })
                  }
                  placeholder="Jl. Sudirman No. 12, RT 01/RW 02 (patokan: depan masjid)"
                  className="textarea textarea-bordered textarea-sm w-full rounded-xl"
                />
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Link Google Maps (Opsional)
                </legend>
                <input
                  type="url"
                  value={addrForm.mapsUrl}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, mapsUrl: e.target.value })
                  }
                  placeholder="https://maps.app.goo.gl/..."
                  className="input input-bordered input-sm w-full rounded-xl"
                />
              </fieldset>

              <label className="label cursor-pointer justify-start gap-2.5 p-0 pt-1">
                <input
                  type="checkbox"
                  checked={addrForm.isDefault}
                  onChange={(e) =>
                    setAddrForm({ ...addrForm, isDefault: e.target.checked })
                  }
                  className="checkbox checkbox-primary checkbox-sm rounded-md"
                />
                <span className="text-sm font-medium">
                  Jadikan alamat pengiriman utama
                </span>
              </label>

              <div className="modal-action">
                <button
                  type="button"
                  onClick={closeAddressModal}
                  className="btn btn-ghost btn-sm rounded-full"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="btn btn-primary btn-sm rounded-full px-5 font-bold"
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
            className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
            onClick={closeAddressModal}
          />
        </div>
      )}

      {/* Verified Review Modal */}
      {reviewTarget && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md rounded-3xl">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <div>
                <h3 className="text-lg font-extrabold">Beri Ulasan Produk</h3>
                <p className="text-xs text-base-content/60">
                  {reviewTarget.productName} &bull; Pesanan #
                  {reviewTarget.orderId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="btn btn-ghost btn-circle btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
              <div className="rounded-2xl bg-base-200/60 p-4 text-center">
                <span className="block text-xs font-bold uppercase tracking-wider text-base-content/55">
                  Kepuasan Anda
                </span>
                <div className="mt-2 flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() =>
                        setReviewTarget({ ...reviewTarget, rating: star })
                      }
                      className="btn btn-ghost btn-circle btn-sm"
                      aria-label={`Bintang ${star}`}
                    >
                      <Star
                        className={`h-7 w-7 transition ${
                          star <= reviewTarget.rating
                            ? "fill-warning text-warning"
                            : "text-base-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <span className="mt-1 inline-block text-xs font-extrabold text-warning">
                  {reviewTarget.rating} dari 5 Bintang
                </span>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Ceritakan Pengalaman Anda (Opsional)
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
                  placeholder="Kualitas bahan nyaman, ukuran pas, pengiriman cepat..."
                  className="textarea textarea-bordered w-full rounded-2xl text-sm"
                />
              </fieldset>

              <div className="modal-action">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="btn btn-ghost btn-sm rounded-full"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingReview}
                  className="btn btn-primary btn-sm rounded-full px-5 font-bold"
                >
                  {savingReview ? "Mengirim..." : "Publikasikan Ulasan"}
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
            onClick={() => setReviewTarget(null)}
          />
        </div>
      )}

      {/* Customer Self-Cancel Confirmation Modal */}
      {cancelOrderTarget && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md rounded-3xl p-6">
            <h3 className="text-lg font-extrabold">
              Batalkan Pesanan #{cancelOrderTarget.id}?
            </h3>
            <p className="mt-2 text-sm text-base-content/70">
              Pesanan akan dibatalkan dan tidak dapat dikembalikan. Stok produk
              serta kuota voucher (jika ada) akan dipulihkan otomatis.
            </p>
            <div className="modal-action">
              <button
                type="button"
                disabled={cancellingOrder}
                onClick={() => setCancelOrderTarget(null)}
                className="btn btn-ghost btn-sm rounded-full"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={cancellingOrder}
                onClick={handleSelfCancelOrder}
                className="btn btn-error btn-sm rounded-full px-5 font-bold"
              >
                {cancellingOrder ? "Membatalkan..." : "Ya, Batalkan Pesanan"}
              </button>
            </div>
          </div>
          <div
            className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
            onClick={() => !cancellingOrder && setCancelOrderTarget(null)}
          />
        </div>
      )}

      {returnTarget && (
        <div className="modal modal-open">
          <div className="modal-box max-h-[90vh] max-w-lg overflow-y-auto rounded-3xl p-6">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold">
                  Ajukan Retur / Refund (#{returnTarget.id})
                </h3>
                <p className="text-xs text-base-content/60">
                  Nilai pesanan:{" "}
                  <strong className="tabular-nums">
                    {formatCurrency(returnTarget.totalAmount)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="btn btn-ghost btn-circle btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              className="mt-4 space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setReturnError(null);
                const selectedReturnItems = Object.entries(returnItemQtyMap)
                  .filter(([, qty]) => qty > 0)
                  .map(([orderItemId, quantity]) => ({
                    orderItemId: Number(orderItemId),
                    quantity,
                  }));
                if (selectedReturnItems.length === 0) {
                  setReturnError(
                    "Pilih minimal 1 item produk untuk diajukan retur/refund"
                  );
                  return;
                }
                if (returnDescription.trim().length < 10) {
                  setReturnError("Jelaskan kendala minimal 10 karakter");
                  return;
                }
                setSubmittingReturn(true);
                try {
                  const res = await fetch(
                    `/api/orders/${returnTarget.id}/return`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        type: returnType,
                        reason: returnReason,
                        description: returnDescription.trim(),
                        evidenceUrl: returnEvidenceUrl,
                        items: selectedReturnItems,
                        refundBankName: refundBankName.trim() || null,
                        refundAccountNumber: refundAccountNumber.trim() || null,
                        refundAccountHolder: refundAccountHolder.trim() || null,
                      }),
                    }
                  );
                  const json = await res.json();
                  if (!res.ok) {
                    setReturnError(
                      json.message ?? "Gagal mengirim pengajuan retur"
                    );
                    return;
                  }
                  setMsg(
                    `Pengajuan retur/refund untuk pesanan #${returnTarget.id} berhasil dikirim.`
                  );
                  setReturnTarget(null);
                  loadProfile();
                } catch {
                  setReturnError("Terjadi kesalahan jaringan");
                } finally {
                  setSubmittingReturn(false);
                }
              }}
            >
              {/* Partial Item Selector */}
              <div className="space-y-2 rounded-2xl border border-base-300 bg-base-200/40 p-3">
                <span className="block text-xs font-bold text-base-content">
                  Pilih Item &amp; Jumlah yang Diajukan Retur
                </span>
                <div className="space-y-2">
                  {returnTarget.items.map((item) => {
                    const qty = returnItemQtyMap[item.id] ?? 0;
                    const checked = qty > 0;
                    const displayName =
                      item.productName || item.product?.name || "Produk";
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-base-100 p-2.5 text-xs"
                      >
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setReturnItemQtyMap((prev) => ({
                                ...prev,
                                [item.id]: e.target.checked ? item.quantity : 0,
                              }))
                            }
                            className="checkbox checkbox-primary checkbox-xs"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-bold">{displayName}</p>
                            {item.variantName && (
                              <p className="text-[11px] text-primary">
                                {item.variantName}
                              </p>
                            )}
                          </div>
                        </label>
                        {checked && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-base-content/60">
                              Qty:
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={item.quantity}
                              value={qty}
                              onChange={(e) => {
                                const val = Math.max(
                                  1,
                                  Math.min(
                                    item.quantity,
                                    Number(e.target.value) || 1
                                  )
                                );
                                setReturnItemQtyMap((prev) => ({
                                  ...prev,
                                  [item.id]: val,
                                }));
                              }}
                              className="input input-bordered input-xs w-14 text-center font-bold"
                            />
                            <span className="text-[11px] text-base-content/50">
                              / {item.quantity}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Jenis Pengajuan
                </legend>
                <select
                  value={returnType}
                  onChange={(e) =>
                    setReturnType(
                      e.target.value as "return_refund" | "refund_only"
                    )
                  }
                  className="select select-bordered select-sm w-full rounded-xl"
                >
                  <option value="return_refund">
                    Kembalikan Barang &amp; Refund Dana
                  </option>
                  <option value="refund_only">Refund Dana Saja</option>
                </select>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Alasan Kendala
                </legend>
                <select
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  className="select select-bordered select-sm w-full rounded-xl"
                >
                  <option value="Barang rusak / cacat">
                    Barang rusak / cacat
                  </option>
                  <option value="Barang tidak sesuai pesanan">
                    Barang tidak sesuai pesanan
                  </option>
                  <option value="Ukuran / varian salah">
                    Ukuran / varian salah
                  </option>
                  <option value="Barang kurang / tidak lengkap">
                    Barang kurang / tidak lengkap
                  </option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Detail Kendala *
                </legend>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  maxLength={1000}
                  value={returnDescription}
                  onChange={(e) => setReturnDescription(e.target.value)}
                  placeholder="Ceritakan kondisi barang yang diterima secara jelas..."
                  className="textarea textarea-bordered w-full rounded-xl text-sm"
                />
              </fieldset>

              <div className="space-y-2 rounded-2xl border border-base-300 bg-base-200/35 p-3">
                <span className="block text-xs font-bold text-base-content">
                  Rekening / E-Wallet Tujuan Refund (Opsional)
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={refundBankName}
                    onChange={(e) => setRefundBankName(e.target.value)}
                    placeholder="Bank / E-Wallet (BCA, GoPay)"
                    className="input input-bordered input-xs w-full rounded-lg"
                  />
                  <input
                    type="text"
                    value={refundAccountNumber}
                    onChange={(e) => setRefundAccountNumber(e.target.value)}
                    placeholder="No. Rekening / HP"
                    className="input input-bordered input-xs w-full rounded-lg font-mono"
                  />
                  <input
                    type="text"
                    value={refundAccountHolder}
                    onChange={(e) => setRefundAccountHolder(e.target.value)}
                    placeholder="Atas Nama"
                    className="input input-bordered input-xs w-full rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-base-content/80">
                  Foto Bukti (Opsional)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="btn btn-outline btn-xs h-8 cursor-pointer gap-1.5 rounded-full px-3">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingReturnEvidence
                      ? "Mengunggah..."
                      : returnEvidenceUrl
                        ? "Ganti Foto"
                        : "Unggah Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingReturnEvidence}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        setReturnError(null);
                        setUploadingReturnEvidence(true);
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          fd.append("folder", "returns");
                          const res = await fetch("/api/upload", {
                            method: "POST",
                            body: fd,
                          });
                          const json = await res.json();
                          if (!res.ok) {
                            setReturnError(
                              json.message ?? "Gagal mengunggah foto bukti"
                            );
                            return;
                          }
                          setReturnEvidenceUrl(json.data.url);
                        } catch {
                          setReturnError("Gagal mengunggah foto bukti");
                        } finally {
                          setUploadingReturnEvidence(false);
                        }
                      }}
                    />
                  </label>
                  {returnEvidenceUrl && (
                    <a
                      href={returnEvidenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="link link-primary inline-flex items-center gap-1 text-xs font-semibold"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Lihat Foto
                    </a>
                  )}
                </div>
              </div>

              {returnError && (
                <div className="alert alert-error alert-soft rounded-xl py-2 text-xs font-semibold">
                  <span>{returnError}</span>
                </div>
              )}

              <div className="modal-action mt-2">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="btn btn-ghost btn-sm rounded-full"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingReturn || uploadingReturnEvidence}
                  className="btn btn-primary btn-sm rounded-full px-5 font-bold"
                >
                  {submittingReturn ? "Mengirim..." : "Kirim Pengajuan"}
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
            onClick={() => setReturnTarget(null)}
          />
        </div>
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
