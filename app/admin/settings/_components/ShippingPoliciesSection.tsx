"use client";

import type { Dispatch, SetStateAction } from "react";
import { Truck } from "lucide-react";
import {
  SHIPPING_ZONE_LABELS,
  type ShippingZoneId,
} from "@/src/shared/lib/shipping";
import type { StoreSettingsData } from "@/src/shared/lib/store-settings";

interface ShippingPoliciesSectionProps {
  form: StoreSettingsData;
  setForm: Dispatch<SetStateAction<StoreSettingsData>>;
}

export default function ShippingPoliciesSection({
  form,
  setForm,
}: ShippingPoliciesSectionProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5 border-b border-base-200 pb-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-box bg-success/10 text-success">
          <Truck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold">Pengiriman &amp; Pembayaran</h2>
          <p className="text-xs text-base-content/60">
            Ongkos kirim berlaku otomatis saat checkout &amp; pembuatan pesanan.
            Rekening &amp; QRIS tampil pada instruksi pembayaran.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            Minimal Belanja Gratis Ongkir (Rp)
          </legend>
          <input
            type="number"
            required
            min={0}
            step={5000}
            value={form.shippingConfig.freeShippingMinSubtotal}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                shippingConfig: {
                  ...p.shippingConfig,
                  freeShippingMinSubtotal: Math.max(
                    0,
                    Number(e.target.value) || 0
                  ),
                },
              }))
            }
            className="input input-bordered w-full"
          />
          <p className="label text-xs text-base-content/55">
            Berlaku untuk layanan Hemat &amp; Reguler. Isi 0 untuk menonaktifkan
            promo gratis ongkir.
          </p>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            Batas Waktu Bayar Transfer/QRIS (Jam) *
          </legend>
          <input
            type="number"
            required
            min={1}
            max={168}
            step={1}
            value={form.paymentExpiryHours}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                paymentExpiryHours: Math.min(
                  168,
                  Math.max(1, Number(e.target.value) || 1)
                ),
              }))
            }
            className="input input-bordered w-full"
          />
          <p className="label text-xs text-base-content/55">
            Pesanan belum dibayar otomatis dibatalkan &amp; stok kembali setelah
            batas ini (1–168 jam).
          </p>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            Selesai Otomatis Setelah Tiba (Hari) *
          </legend>
          <input
            type="number"
            required
            min={1}
            max={30}
            value={form.autoCompleteDays ?? 3}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                autoCompleteDays: Math.min(
                  30,
                  Math.max(1, Number(e.target.value) || 1)
                ),
              }))
            }
            className="input input-bordered w-full tabular-nums"
          />
          <p className="label text-xs text-base-content/55">
            Pesanan berstatus tiba (delivered) otomatis selesai jika tidak ada
            komplain/retur (1–30 hari).
          </p>
        </fieldset>

        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            Batas Waktu Pengajuan Retur (Hari) *
          </legend>
          <input
            type="number"
            required
            min={1}
            max={60}
            value={form.returnWindowDays ?? 7}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                returnWindowDays: Math.min(
                  60,
                  Math.max(1, Number(e.target.value) || 1)
                ),
              }))
            }
            className="input input-bordered w-full tabular-nums"
          />
          <p className="label text-xs text-base-content/55">
            Pembeli dapat mengajukan retur/refund maksimal sekian hari setelah
            pesanan diterima (1–60 hari).
          </p>
        </fieldset>
      </div>

      <div className="space-y-3 rounded-box border border-base-300 bg-base-200/35 p-4">
        <div>
          <h3 className="text-sm font-bold">
            Tarif Ongkir Dasar per Kilogram (Zona Wilayah)
          </h3>
          <p className="text-xs text-base-content/60">
            Tarif dasar untuk layanan Reguler per kg. Layanan Hemat otomatis
            0,8&times; dan Express 1,6&times; dari tarif zona.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(Object.keys(SHIPPING_ZONE_LABELS) as ShippingZoneId[]).map(
            (zoneId) => (
              <fieldset key={zoneId} className="fieldset">
                <legend className="fieldset-legend text-xs">
                  {SHIPPING_ZONE_LABELS[zoneId]} (Rp/kg)
                </legend>
                <input
                  type="number"
                  required
                  min={0}
                  step={500}
                  value={form.shippingConfig.zoneRates[zoneId]}
                  onChange={(e) => {
                    const nextRate = Math.max(0, Number(e.target.value) || 0);
                    setForm((p) => ({
                      ...p,
                      shippingFee:
                        zoneId === "jawa_bali" ? nextRate : p.shippingFee,
                      shippingConfig: {
                        ...p.shippingConfig,
                        zoneRates: {
                          ...p.shippingConfig.zoneRates,
                          [zoneId]: nextRate,
                        },
                      },
                    }));
                  }}
                  className="input input-bordered input-sm w-full tabular-nums"
                />
              </fieldset>
            )
          )}
        </div>
      </div>
    </div>
  );
}
