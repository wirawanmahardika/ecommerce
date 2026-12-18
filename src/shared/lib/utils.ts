export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

export function formatRemainingPaymentTime(
  expiresAt: string | Date,
  nowMs: number = Date.now()
): { expired: boolean; label: string; isUrgent: boolean } {
  const diffMs = new Date(expiresAt).getTime() - nowMs;
  if (diffMs <= 0) {
    return { expired: true, label: "Kedaluwarsa", isUrgent: true };
  }

  const totalMinutes = Math.ceil(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const isUrgent = diffMs <= 2 * 60 * 60 * 1000;

  if (days > 0) {
    return {
      expired: false,
      label: hours > 0 ? `${days} hari ${hours} jam lagi` : `${days} hari lagi`,
      isUrgent: false,
    };
  }
  if (hours > 0) {
    return {
      expired: false,
      label:
        minutes > 0 ? `${hours} jam ${minutes} menit lagi` : `${hours} jam lagi`,
      isUrgent,
    };
  }
  return {
    expired: false,
    label: `${Math.max(1, minutes)} menit lagi`,
    isUrgent: true,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export async function fileToDataUrl(file: File | null): Promise<string | null> {
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    return null;
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const mime = file.type || "image/png";
  return `data:${mime};base64,${buffer.toString("base64")}`;
}
