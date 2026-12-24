export interface WhatsAppStatusData {
  status: "disconnected" | "connecting" | "qr" | "connected";
  qrDataUrl: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  hasSavedSession: boolean;
  lastError: string | null;
  updatedAt: string;
}

export const WHATSAPP_STATUS_META: Record<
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
