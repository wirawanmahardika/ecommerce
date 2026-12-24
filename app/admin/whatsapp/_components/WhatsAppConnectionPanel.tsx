"use client";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Power,
  QrCode,
  RefreshCw,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  WHATSAPP_STATUS_META,
  type WhatsAppStatusData,
} from "./whatsapp-admin.contract";

interface WhatsAppConnectionPanelProps {
  wa: WhatsAppStatusData | null;
  connecting: boolean;
  disconnecting: boolean;
  onConnect: (forceFresh?: boolean) => void;
  onRequestDisconnect: () => void;
}

export default function WhatsAppConnectionPanel({
  wa,
  connecting,
  disconnecting,
  onConnect,
  onRequestDisconnect,
}: WhatsAppConnectionPanelProps) {
  const statusMeta = wa
    ? WHATSAPP_STATUS_META[wa.status]
    : WHATSAPP_STATUS_META.disconnected;

  return (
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
            <p className="font-bold text-base-content">Cara Menghubungkan:</p>
            <ol className="list-inside list-decimal space-y-1 text-left">
              <li>Buka aplikasi WhatsApp di ponsel Anda.</li>
              <li>
                Ketuk <strong>Perangkat Tertaut (Linked Devices)</strong> di
                menu pengaturan.
              </li>
              <li>
                Pilih <strong>Tautkan Perangkat</strong> lalu arahkan kamera ke
                kode QR di atas.
              </li>
            </ol>
            <p className="pt-1 text-[11px] text-base-content/55">
              QR diperbarui otomatis secara berkala. Halaman ini akan berubah
              menjadi &quot;Terhubung&quot; sesaat setelah scan berhasil.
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
            onClick={() => onConnect(false)}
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
            onClick={() => onConnect(true)}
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
            onClick={onRequestDisconnect}
            className="btn btn-outline btn-error btn-sm gap-2 rounded-full px-4 font-bold"
          >
            <Power className="h-3.5 w-3.5" />
            Putuskan &amp; Hapus Sesi
          </button>
        )}
      </div>
    </section>
  );
}
