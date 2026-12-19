"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { formatWeight } from "@/src/shared/lib/shipping";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

interface InvoiceOrder {
  id: number;
  status: string;
  paymentMethod: "cod" | "transfer" | "qris";
  paymentStatus: "unpaid" | "waiting_verification" | "paid" | "rejected";
  voucherCode?: string | null;
  discountAmount: number;
  subtotal: number;
  shippingFee: number;
  shippingServiceLabel?: string | null;
  shippingWeightGrams?: number;
  totalAmount: number;
  shippingAddress: string;
  buyerNote?: string | null;
  courier?: string | null;
  trackingNumber?: string | null;
  createdAt: string;
  user?: { fullname: string; username: string; email: string } | null;
  items: Array<{
    id: number;
    productName: string;
    variantName?: string | null;
    variantSku?: string | null;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    product?: { name: string } | null;
  }>;
  returnRequest?: {
    status: string;
    refundAmount: number;
  } | null;
}

const PAYMENT_LABEL: Record<InvoiceOrder["paymentMethod"], string> = {
  cod: "COD (Bayar di Tempat)",
  transfer: "Transfer Bank",
  qris: "QRIS",
};

const PAYMENT_STATUS_LABEL: Record<InvoiceOrder["paymentStatus"], string> = {
  unpaid: "Belum Dibayar",
  waiting_verification: "Menunggu Verifikasi",
  paid: "LUNAS",
  rejected: "Bukti Ditolak",
};

function OrderInvoiceContent() {
  const params = useParams<{ id: string }>();
  const { settings } = useStoreSettings();
  const [order, setOrder] = useState<InvoiceOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const id = params?.id;
    if (!id) return;
    let active = true;
    fetch(`/api/orders/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.message ?? "Gagal memuat invoice");
        return json.data as InvoiceOrder;
      })
      .then((data) => {
        if (active) setOrder(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Gagal memuat invoice");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params?.id]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-base-200">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-base-200 px-4 text-center">
        <p className="text-base font-bold text-error">
          {error ?? "Invoice tidak ditemukan"}
        </p>
        <Link href="/profile?tab=orders" className="btn btn-primary btn-sm">
          Kembali ke Pesanan
        </Link>
      </div>
    );
  }

  const createdDate = new Date(order.createdAt);
  const invoiceCode = `INV-${createdDate.getFullYear()}${String(
    createdDate.getMonth() + 1
  ).padStart(2, "0")}${String(createdDate.getDate()).padStart(2, "0")}-${String(
    order.id
  ).padStart(5, "0")}`;

  const refundedAmount =
    order.returnRequest?.status === "refunded"
      ? order.returnRequest.refundAmount
      : 0;

  return (
    <div className="min-h-screen bg-base-200 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="btn btn-ghost btn-sm gap-1.5"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="btn btn-primary btn-sm gap-2 font-bold"
        >
          <Printer className="h-4 w-4" />
          Cetak / Simpan PDF
        </button>
      </div>

      <article className="mx-auto max-w-3xl rounded-2xl border border-base-300 bg-base-100 p-6 shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-none print:p-6 print:shadow-none">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-base-300 pb-6">
          <div className="flex items-center gap-3">
            <img
              src={settings.logoUrl || "/logo.svg"}
              alt={settings.storeName}
              className="h-12 w-12 rounded-xl border border-base-200 object-cover"
            />
            <div>
              <h1 className="text-xl font-extrabold">{settings.storeName}</h1>
              {settings.contactEmail && (
                <p className="text-xs text-base-content/65">
                  {settings.contactEmail}
                  {settings.contactPhone ? ` • ${settings.contactPhone}` : ""}
                </p>
              )}
              {settings.storeAddress && (
                <p className="max-w-sm text-xs text-base-content/60">
                  {settings.storeAddress}
                </p>
              )}
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              INVOICE PEMESANAN
            </p>
            <p className="mt-0.5 font-mono text-base font-extrabold">
              {invoiceCode}
            </p>
            <p className="text-xs text-base-content/60">
              Tanggal: {formatDate(order.createdAt)}
            </p>
            <span
              className={`badge badge-sm mt-2 font-bold ${
                order.paymentStatus === "paid"
                  ? "badge-success"
                  : order.status === "cancelled"
                    ? "badge-error"
                    : "badge-warning"
              }`}
            >
              {order.status === "cancelled"
                ? "DIBATALKAN"
                : PAYMENT_STATUS_LABEL[order.paymentStatus]}
            </span>
          </div>
        </header>

        {/* Buyer & Shipping Meta */}
        <section className="grid grid-cols-1 gap-6 border-b border-base-200 py-6 text-xs sm:grid-cols-2">
          <div className="space-y-1">
            <p className="font-bold uppercase tracking-wider text-base-content/50">
              Diterbitkan Untuk
            </p>
            <p className="text-sm font-extrabold">
              {order.user?.fullname ?? "-"}
            </p>
            <p className="text-base-content/70">
              @{order.user?.username ?? "-"} • {order.user?.email ?? "-"}
            </p>
            <p className="pt-1 leading-relaxed text-base-content/80">
              {order.shippingAddress}
            </p>
          </div>

          <div className="space-y-1 sm:text-right">
            <p className="font-bold uppercase tracking-wider text-base-content/50">
              Pembayaran &amp; Pengiriman
            </p>
            <p>
              Metode:{" "}
              <strong>{PAYMENT_LABEL[order.paymentMethod]}</strong>
            </p>
            {order.shippingServiceLabel && (
              <p>
                Layanan: <strong>{order.shippingServiceLabel}</strong>
                {order.shippingWeightGrams
                  ? ` (${formatWeight(order.shippingWeightGrams)})`
                  : ""}
              </p>
            )}
            {(order.courier || order.trackingNumber) && (
              <p>
                Ekspedisi: <strong>{order.courier || "-"}</strong>
                {order.trackingNumber ? ` • Resi: ${order.trackingNumber}` : ""}
              </p>
            )}
            {order.buyerNote && (
              <p className="pt-1 text-base-content/75">
                Catatan: <em>&ldquo;{order.buyerNote}&rdquo;</em>
              </p>
            )}
          </div>
        </section>

        {/* Line Items */}
        <section className="py-6">
          <table className="table table-sm w-full">
            <thead>
              <tr className="border-b border-base-300 text-xs uppercase text-base-content/60">
                <th className="pl-0">Produk</th>
                <th className="text-center">Qty</th>
                <th className="text-right">Harga Satuan</th>
                <th className="pr-0 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-b border-base-200">
                  <td className="py-3 pl-0">
                    <p className="font-bold">
                      {item.productName || item.product?.name || "Produk"}
                    </p>
                    {(item.variantName || item.variantSku) && (
                      <p className="text-xs text-base-content/60">
                        {item.variantName ?? ""}
                        {item.variantSku ? ` • SKU: ${item.variantSku}` : ""}
                      </p>
                    )}
                  </td>
                  <td className="text-center font-semibold tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="text-right tabular-nums">
                    {formatCurrency(item.unitPrice)}
                  </td>
                  <td className="pr-0 text-right font-bold tabular-nums">
                    {formatCurrency(item.totalPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Financial Summary */}
        <section className="flex justify-end border-t border-base-300 pt-5">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-base-content/75">
              <span>Subtotal Produk</span>
              <span className="tabular-nums">
                {formatCurrency(order.subtotal)}
              </span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-success">
                <span>
                  Diskon{order.voucherCode ? ` (${order.voucherCode})` : ""}
                </span>
                <span className="tabular-nums">
                  -{formatCurrency(order.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base-content/75">
              <span>Ongkos Kirim</span>
              <span className="tabular-nums">
                {order.shippingFee === 0
                  ? "GRATIS"
                  : formatCurrency(order.shippingFee)}
              </span>
            </div>
            <div className="flex justify-between border-t border-base-300 pt-2.5 text-base font-extrabold">
              <span>Total Tagihan</span>
              <span className="text-primary tabular-nums">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>
            {refundedAmount > 0 && (
              <>
                <div className="flex justify-between text-error">
                  <span>Refund Dikembalikan</span>
                  <span className="tabular-nums">
                    -{formatCurrency(refundedAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-base-200 pt-2 text-sm font-extrabold">
                  <span>Nilai Bersih Akhir</span>
                  <span className="tabular-nums">
                    {formatCurrency(
                      Math.max(0, order.totalAmount - refundedAmount)
                    )}
                  </span>
                </div>
              </>
            )}
          </div>
        </section>

        <footer className="mt-10 border-t border-base-200 pt-4 text-center text-[11px] text-base-content/55">
          Invoice ini sah dan diterbitkan secara elektronik oleh{" "}
          {settings.storeName}.
        </footer>
      </article>
    </div>
  );
}

export default function OrderInvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-base-200">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      }
    >
      <OrderInvoiceContent />
    </Suspense>
  );
}
