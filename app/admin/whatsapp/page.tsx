"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Power,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import { useToast } from "@/src/shared/ui/ToastProvider";

interface WhatsAppStatusData {
  status: "disconnected" | "connecting" | "qr" | "connected";
  qrDataUrl: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  hasSavedSession: boolean;
  lastError: string | null;
  updatedAt: string;
}

const STATUS_META: Record<
  WhatsAppStatusData["status"],
  { label: string; badgeClass: string; desc: string }
> = {
  connected: {
    label: "Terhubung",
    badgeClass: "badge-success",
    desc: "WhatsApp aktif dan siap mengirim kode OTP ke pelanggan.",
  },
  qr: {
    label: "Menunggu Scan QR",
    badgeClass: "badge-warning",
    desc: "Pindai kode QR di bawah ini menggunakan aplikasi WhatsApp di ponsel Anda.",
  },
  connecting: {
    label: "Menyambungkan...",
    badgeClass: "badge-info",
    desc: "Sedang membangun koneksi ke server WhatsApp Web...",
  },
  disconnected: {
    label: "Terputus",
    badgeClass: "badge-error",
    desc: "Belum ada koneksi WhatsApp aktif. Klik tombol Hubungkan untuk memulai login QR.",
  },
};

export default function AdminWhatsAppPage() {
  const { toast } = useToast();
  const [wa, setWa] = useState<WhatsAppStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);

  const [testPhone, setTestPhone] = useState("");
  const [testMessage, setTestMessage] = useState(
    "Halo! Ini adalah pesan uji dari TokoSedia. Koneksi WhatsApp OTP berhasil terhubung."
  );
  const [sendingTest, setSendingTest] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/whatsapp", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.data) {
        setWa(json.data);
      }
    } catch {
      // Abaikan gangguan polling sementara
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/whatsapp", { cache: "no-store" })
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (active && ok && json.data) {
          setWa(json.data);
        }
      })
      .catch(() => {
        // Abaikan gangguan jaringan awal
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!wa) return;
    const intervalMs =
      wa.status === "connecting" || wa.status === "qr" ? 2500 : 15000;
    const timer = setInterval(() => {
      fetchStatus();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [wa, fetchStatus]);

  const handleConnect = async (forceFresh = false) => {
    setConnecting(true);
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "connect", forceFresh }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menghubungkan WhatsApp", "error");
        return;
      }
      if (json.data) {
        setWa(json.data);
      }
      toast(
        forceFresh
          ? "Membuat sesi QR baru..."
          : "Menginisialisasi koneksi WhatsApp...",
        "info"
      );
      setTimeout(() => {
        fetchStatus();
      }, 1500);
    } catch {
      toast("Terjadi kesalahan jaringan saat menghubungkan WhatsApp", "error");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal memutuskan koneksi WhatsApp", "error");
        return;
      }
      if (json.data) {
        setWa(json.data);
      }
      toast("Koneksi WhatsApp diputuskan dan sesi berhasil dihapus", "success");
      setConfirmDisconnectOpen(false);
    } catch {
      toast("Terjadi kesalahan saat memutuskan koneksi WhatsApp", "error");
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPhone.trim()) return;
    setSendingTest(true);
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          phoneNumber: testPhone.trim(),
          message: testMessage.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal mengirim pesan uji", "error");
        return;
      }
      toast(json.message ?? "Pesan uji berhasil dikirim", "success");
    } catch {
      toast("Terjadi kesalahan saat mengirim pesan uji", "error");
    } finally {
      setSendingTest(false);
    }
  };

  const statusMeta = wa ? STATUS_META[wa.status] : STATUS_META.disconnected;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Koneksi WhatsApp OTP
          </h1>
          <p className="mt-1 text-sm text-base-content/65">
            Hubungkan akun WhatsApp toko melalui QR Code untuk mengirim kode OTP
            verifikasi nomor pelanggan secara otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchStatus()}
          disabled={loading}
          className="btn btn-outline btn-sm gap-2 rounded-full"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang Status
        </button>
      </div>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center rounded-3xl border border-base-300/85 bg-base-100">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Status & QR Panel */}
          <section className="space-y-5 rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-base-200 pb-4">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    wa?.status === "connected"
                      ? "bg-success/15 text-success"
                      : wa?.status === "qr" || wa?.status === "connecting"
                        ? "bg-warning/15 text-warning"
                        : "bg-base-200 text-base-content/60"
                  }`}
                >
                  {wa?.status === "connected" ? (
                    <Wifi className="h-5 w-5" />
                  ) : wa?.status === "connecting" ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : wa?.status === "qr" ? (
                    <QrCode className="h-5 w-5" />
                  ) : (
                    <WifiOff className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold">Status Perangkat</h2>
                    <span
                      className={`badge badge-soft badge-sm font-bold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-base-content/65">
                    {statusMeta.desc}
                  </p>
                </div>
              </div>
            </div>

            {wa?.lastError && (
              <div
                role="alert"
                className="alert alert-warning alert-soft rounded-2xl text-xs font-semibold"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{wa.lastError}</span>
              </div>
            )}

            {/* Info akun terhubung */}
            {wa?.status === "connected" && (
              <div className="rounded-2xl border border-success/30 bg-success/8 p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-base-content">
                      WhatsApp Aktif &amp; Siap Mengirim OTP
                    </p>
                    <p className="text-xs text-base-content/75">
                      Nomor terhubung:{" "}
                      <span className="font-mono font-bold">
                        {wa.phoneNumber ? `+${wa.phoneNumber}` : "Tidak diketahui"}
                      </span>
                      {wa.pushName ? ` (${wa.pushName})` : ""}
                    </p>
                    <p className="text-[11px] text-base-content/60">
                      Sesi login tersimpan aman di database PostgreSQL sehingga
                      otomatis tersambung kembali setelah server restart.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Area QR Code */}
            {wa?.status === "qr" && wa.qrDataUrl && (
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-base-300 bg-base-200/45 p-6 text-center">
                <div className="rounded-2xl border border-base-300 bg-white p-3 shadow-sm">
                  <img
                    src={wa.qrDataUrl}
                    alt="QR Code Login WhatsApp"
                    className="h-60 w-60 object-contain"
                  />
                </div>
                <div className="max-w-md space-y-1.5 text-xs text-base-content/75">
                  <p className="font-bold text-base-content">
                    Cara Menghubungkan:
                  </p>
                  <ol className="list-inside list-decimal space-y-1 text-left">
                    <li>Buka aplikasi WhatsApp di ponsel Anda.</li>
                    <li>
                      Ketuk <strong>Perangkat Tertaut (Linked Devices)</strong>{" "}
                      di menu pengaturan.
                    </li>
                    <li>
                      Pilih <strong>Tautkan Perangkat</strong> lalu arahkan
                      kamera ke kode QR di atas.
                    </li>
                  </ol>
                  <p className="pt-1 text-[11px] text-base-content/55">
                    QR diperbarui otomatis secara berkala. Halaman ini akan
                    berubah menjadi &quot;Terhubung&quot; sesaat setelah scan
                    berhasil.
                  </p>
                </div>
              </div>
            )}

            {wa?.status === "connecting" && !wa.qrDataUrl && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-base-300/70 bg-base-200/40 p-10 text-center">
                <span className="loading loading-spinner loading-lg text-primary" />
                <p className="text-sm font-bold">
                  Menyiapkan koneksi &amp; QR Code WhatsApp...
                </p>
                <p className="text-xs text-base-content/60">
                  Mohon tunggu beberapa detik, QR akan muncul otomatis di sini.
                </p>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {wa?.status !== "connected" && (
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => handleConnect(false)}
                  className="btn btn-primary btn-sm gap-2 rounded-full px-5 font-bold"
                >
                  {connecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <QrCode className="h-4 w-4" />
                  )}
                  {wa?.hasSavedSession
                    ? "Sambungkan Sesi Tersimpan"
                    : "Hubungkan & Tampilkan QR"}
                </button>
              )}

              {(wa?.status === "qr" ||
                wa?.status === "connecting" ||
                (wa?.status === "disconnected" && wa.hasSavedSession)) && (
                <button
                  type="button"
                  disabled={connecting}
                  onClick={() => handleConnect(true)}
                  className="btn btn-outline btn-sm gap-2 rounded-full px-4 font-bold"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Buat QR Baru
                </button>
              )}

              {(wa?.status === "connected" || wa?.hasSavedSession) && (
                <button
                  type="button"
                  disabled={disconnecting}
                  onClick={() => setConfirmDisconnectOpen(true)}
                  className="btn btn-outline btn-error btn-sm gap-2 rounded-full px-4 font-bold"
                >
                  <Power className="h-3.5 w-3.5" />
                  Putuskan &amp; Hapus Sesi
                </button>
              )}
            </div>
          </section>

          {/* Test Message & Security Info */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs">
              <div className="mb-4 flex items-center gap-2.5 border-b border-base-200 pb-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <MessageCircle className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold">Uji Kirim Pesan</h2>
                  <p className="text-xs text-base-content/60">
                    Pastikan pengiriman WhatsApp berjalan lancar
                  </p>
                </div>
              </div>

              <form onSubmit={handleSendTest} className="space-y-3.5">
                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs font-bold">
                    Nomor WhatsApp Tujuan
                  </legend>
                  <input
                    type="tel"
                    required
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="Contoh: 081234567890 atau 6281234567890"
                    disabled={wa?.status !== "connected"}
                    className="input input-bordered input-sm w-full rounded-xl"
                  />
                </fieldset>

                <fieldset className="fieldset">
                  <legend className="fieldset-legend text-xs font-bold">
                    Isi Pesan Uji
                  </legend>
                  <textarea
                    rows={3}
                    value={testMessage}
                    onChange={(e) => setTestMessage(e.target.value)}
                    disabled={wa?.status !== "connected"}
                    className="textarea textarea-bordered w-full rounded-xl text-xs"
                  />
                </fieldset>

                <button
                  type="submit"
                  disabled={wa?.status !== "connected" || sendingTest}
                  className="btn btn-primary btn-sm w-full gap-2 rounded-full font-bold"
                >
                  {sendingTest ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {sendingTest ? "Mengirim..." : "Kirim Pesan Uji"}
                </button>
              </form>
            </section>

            <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs">
              <div className="mb-3 flex items-center gap-2 text-sm font-extrabold">
                <ShieldCheck className="h-4.5 w-4.5 text-primary" />
                <span>Catatan Operasional &amp; Keamanan</span>
              </div>
              <ul className="space-y-2 text-xs text-base-content/70">
                <li className="flex items-start gap-2">
                  <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Disarankan menggunakan nomor WhatsApp khusus bisnis/toko
                    (bukan nomor pribadi utama) untuk pengiriman OTP.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Setiap kode OTP pelanggan disimpan dalam bentuk hash
                    SHA-256, berlaku 5 menit, dibatasi 5 percobaan salah, dan
                    dilindungi rate limiting.
                  </span>
                </li>
              </ul>
            </section>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmDisconnectOpen}
        title="Putuskan Koneksi WhatsApp?"
        description="Sesi WhatsApp yang tersimpan akan dihapus dan pengiriman OTP WhatsApp ke pelanggan akan berhenti hingga Anda scan QR ulang."
        confirmLabel="Ya, Putuskan"
        confirmTone="error"
        loading={disconnecting}
        onCancel={() => setConfirmDisconnectOpen(false)}
        onConfirm={handleDisconnect}
      />
    </div>
  );
}
