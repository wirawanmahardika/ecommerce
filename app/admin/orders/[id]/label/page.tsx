"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer, Scissors, Truck } from "lucide-react";
import { formatWeight } from "@/src/shared/lib/shipping";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

interface LabelOrder {
  id: number;
  status: string;
  paymentMethod: "cod" | "transfer" | "qris";
  paymentStatus: string;
  totalAmount: number;
  shippingAddress: string;
  shippingServiceLabel?: string | null;
  shippingWeightGrams?: number;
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
    product?: { name: string } | null;
  }>;
}

function AdminShippingLabelContent() {
  const params = useParams<{ id: string }>();
  const { settings } = useStoreSettings();
  const [order, setOrder] = useState<LabelOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const id = params?.id;
    if (!id) return;
    let active = true;
    fetch(`/api/orders/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok)
          throw new Error(json.message ?? "Gagal memuat label pengiriman");
        return json.data as LabelOrder;
      })
      .then((data) => {
        if (active) setOrder(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat label pengiriman"
          );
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
      <div className="flex min-h-64 items-center justify-center">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="font-bold text-error">
          {error ?? "Label pengiriman tidak ditemukan"}
        </p>
        <Link href="/admin/orders" className="btn btn-primary btn-sm">
          Kembali ke Pesanan
        </Link>
      </div>
    );
  }

  const totalUnits = order.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="space-y-4 pb-8 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/admin/orders" className="btn btn-ghost btn-sm gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar Pesanan
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="btn btn-primary btn-sm gap-2 font-bold"
        >
          <Printer className="h-4 w-4" />
          Cetak Label Pengiriman (A6/Thermal)
        </button>
      </div>

      {/* Printable A6-Proportioned Label */}
      <article className="mx-auto max-w-lg rounded-2xl border-2 border-dashed border-base-content/40 bg-base-100 p-6 text-base-content shadow-sm print:max-w-none print:rounded-none print:border-2 print:border-solid print:border-black print:shadow-none">
        <div className="flex items-center justify-between border-b-2 border-base-content pb-3">
          <div>
            <p className="text-lg font-black uppercase tracking-tight">
              {settings.storeName}
            </p>
            <p className="text-[11px] font-semibold text-base-content/70">
              {settings.contactPhone || settings.contactEmail}
            </p>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center gap-1 rounded-md bg-neutral px-2.5 py-1 font-mono text-xs font-extrabold text-neutral-content">
              <Truck className="h-3.5 w-3.5" />
              ORDER #{order.id}
            </span>
            <p className="mt-1 text-[11px] font-semibold">
              {order.shippingServiceLabel || "Reguler"} •{" "}
              {formatWeight(order.shippingWeightGrams ?? 500)}
            </p>
          </div>
        </div>

        {/* Tracking & Courier Banner */}
        <div className="mt-3 rounded-xl border border-base-300 bg-base-200/70 p-3 text-center">
          <p className="text-[10px] font-bold uppercase tracking-widest text-base-content/60">
            Kurir &amp; Nomor Resi
          </p>
          <p className="mt-0.5 text-sm font-black uppercase">
            {order.courier || "Belum Ditentukan"}
          </p>
          <p className="mt-1 font-mono text-lg font-black tracking-widest">
            {order.trackingNumber || `ORD-${String(order.id).padStart(6, "0")}`}
          </p>
        </div>

        {/* COD vs NON-COD Prominent Indicator */}
        <div
          className={`mt-3 rounded-xl border-2 px-4 py-2.5 text-center font-black ${
            order.paymentMethod === "cod"
              ? "border-error bg-error/10 text-error"
              : "border-success bg-success/10 text-success"
          }`}
        >
          {order.paymentMethod === "cod" ? (
            <>
              <span className="block text-[11px] uppercase tracking-wider">
                COD — TAGIH TUNAI KE PENERIMA
              </span>
              <span className="text-xl tabular-nums">
                {formatCurrency(order.totalAmount)}
              </span>
            </>
          ) : (
            <span className="text-sm uppercase tracking-wider">
              NON-COD (SUDAH DIBAYAR — JANGAN TAGIH)
            </span>
          )}
        </div>

        {/* Recipient & Sender */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-b border-base-300 pb-4 text-xs sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-base-content/55">
              PENERIMA (KEPADA):
            </p>
            <p className="text-sm font-black">{order.user?.fullname ?? "-"}</p>
            <p className="leading-relaxed font-medium">
              {order.shippingAddress}
            </p>
          </div>
          <div className="space-y-1 sm:border-l sm:border-base-300 sm:pl-4">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-base-content/55">
              PENGIRIM (DARI):
            </p>
            <p className="text-sm font-black">{settings.storeName}</p>
            <p className="leading-relaxed text-base-content/80">
              {settings.storeAddress || "Gudang Resmi Toko"}
            </p>
            {settings.contactPhone && (
              <p className="font-semibold">{settings.contactPhone}</p>
            )}
          </div>
        </div>

        {order.buyerNote && (
          <div className="mt-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs">
            <span className="font-extrabold">Catatan Pembeli:</span>{" "}
            {order.buyerNote}
          </div>
        )}

        {/* Packing Checklist */}
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-base-content/60">
            <span className="inline-flex items-center gap-1">
              <Scissors className="h-3 w-3" />
              Daftar Isi Paket ({totalUnits} pcs)
            </span>
            <span>{formatDate(order.createdAt)}</span>
          </div>
          <table className="table table-xs w-full">
            <thead>
              <tr className="bg-base-200 text-[11px]">
                <th>Produk / Varian</th>
                <th>SKU</th>
                <th className="text-right">Qty</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="font-semibold">
                    {item.productName || item.product?.name || "Produk"}
                    {item.variantName ? ` (${item.variantName})` : ""}
                  </td>
                  <td className="font-mono text-[11px]">
                    {item.variantSku || "-"}
                  </td>
                  <td className="text-right font-extrabold tabular-nums">
                    x{item.quantity}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}

export default function AdminShippingLabelPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-base-200">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      }
    >
      <AdminShippingLabelContent />
    </Suspense>
  );
}
