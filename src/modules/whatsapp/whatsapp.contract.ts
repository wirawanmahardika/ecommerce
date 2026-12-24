export type WhatsAppConnectionStatus =
  | "disconnected"
  | "connecting"
  | "qr"
  | "connected";

export interface WhatsAppStatusSnapshot {
  status: WhatsAppConnectionStatus;
  qrDataUrl: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  hasSavedSession: boolean;
  lastError: string | null;
  updatedAt: string;
}
