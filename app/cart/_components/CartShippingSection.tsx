"use client";

import { Check, Truck } from "lucide-react";
import {
  formatWeight,
  type ShippingOptionQuote,
  type ShippingServiceId,
} from "@/src/shared/lib/shipping";
import { formatCurrency } from "@/src/shared/lib/utils";

interface CartShippingSectionProps {
  activeProvince: string;
  totalWeightGrams: number;
  shippingOptions: ShippingOptionQuote[];
  selectedShipping: ShippingOptionQuote;
  shippingService: ShippingServiceId;
  freeShippingMin: number;
  freeShippingRemaining: number;
  onSelectService: (serviceId: ShippingServiceId) => void;
}

export default function CartShippingSection({
  activeProvince,
  totalWeightGrams,
  shippingOptions,
  selectedShipping,
  shippingService,
  freeShippingMin,
  freeShippingRemaining,
  onSelectService,
}: CartShippingSectionProps) {
  return (
    <section className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral text-xs font-extrabold text-neutral-content">
            3
          </span>
          <div>
            <h2 className="text-base font-extrabold">Layanan Pengiriman</h2>
            <p className="text-xs text-base-content/60">
              Zona {selectedShipping.zoneLabel} &bull; Berat{" "}
              {formatWeight(totalWeightGrams || 500)} (
              {selectedShipping.chargeableKg} kg)
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-base-200 px-3 py-1 text-xs font-semibold text-base-content/75">
          <Truck className="h-3.5 w-3.5 text-primary" />
          {activeProvince || "Jawa & Bali"}
        </span>
      </div>

      <div className="space-y-3 p-6">
        {freeShippingMin > 0 && (
          <div
            className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
              freeShippingRemaining === 0
                ? "border-success/35 bg-success/10 text-success"
                : "border-info/30 bg-info/8 text-info"
            }`}
          >
            {freeShippingRemaining === 0 ? (
              <span>
                Selamat! Pesananmu memenuhi syarat{" "}
                <strong>Gratis Ongkir</strong> untuk layanan Hemat &amp;
                Reguler.
              </span>
            ) : (
              <span>
                Tambah belanja{" "}
                <strong className="tabular-nums">
                  {formatCurrency(freeShippingRemaining)}
                </strong>{" "}
                lagi untuk mendapatkan Gratis Ongkir (Hemat &amp; Reguler).
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {shippingOptions.map((opt) => {
            const active = shippingService === opt.serviceId;
            return (
              <label
                key={opt.serviceId}
                className={`relative flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border p-4 transition-all ${
                  active
                    ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                    : "border-base-300 bg-base-100 hover:border-primary/45"
                }`}
              >
                <input
                  type="radio"
                  name="shipping_service"
                  checked={active}
                  onChange={() => onSelectService(opt.serviceId)}
                  className="sr-only"
                />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold">{opt.serviceName}</p>
                    <p className="text-[11px] text-base-content/60">
                      {opt.courierLabel}
                    </p>
                  </div>
                  {active && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
                <div className="flex items-baseline justify-between gap-2 border-t border-base-200 pt-2">
                  <span className="text-[11px] font-medium text-base-content/60">
                    Est. {opt.etaLabel}
                  </span>
                  {opt.isFreeShipping ? (
                    <span className="flex items-center gap-1.5">
                      <span className="text-[11px] text-base-content/45 line-through tabular-nums">
                        {formatCurrency(opt.baseFee)}
                      </span>
                      <span className="badge badge-success badge-xs font-bold">
                        Gratis
                      </span>
                    </span>
                  ) : (
                    <span className="text-sm font-extrabold text-primary tabular-nums">
                      {formatCurrency(opt.fee)}
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </section>
  );
}
