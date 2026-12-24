"use client";

import Link from "next/link";
import { Check, ExternalLink, MapPin } from "lucide-react";
import {
  formatAddressDisplay,
  INDONESIA_PROVINCES,
} from "@/src/modules/addresses/client";
import type { SavedAddress } from "./cart.contract";

interface CartAddressSectionProps {
  addresses: SavedAddress[];
  selectedAddressId: number | "manual";
  manualProvince: string;
  shippingAddress: string;
  onSelectAddress: (id: number | "manual") => void;
  onChangeManualProvince: (province: string) => void;
  onChangeShippingAddress: (address: string) => void;
}

export default function CartAddressSection({
  addresses,
  selectedAddressId,
  manualProvince,
  shippingAddress,
  onSelectAddress,
  onChangeManualProvince,
  onChangeShippingAddress,
}: CartAddressSectionProps) {
  return (
    <section className="overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral text-xs font-extrabold text-neutral-content">
            2
          </span>
          <div>
            <h2 className="text-base font-extrabold">Alamat Pengiriman</h2>
          </div>
        </div>
        <Link
          href="/profile?tab=addresses"
          className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
        >
          <MapPin className="h-3.5 w-3.5" />
          Kelola Buku Alamat
        </Link>
      </div>

      <div className="space-y-4 p-6">
        {addresses.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {addresses.map((addr) => {
              const selected = selectedAddressId === addr.id;
              return (
                <label
                  key={addr.id}
                  className={`relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition-all ${
                    selected
                      ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                      : "border-base-300 bg-base-100 hover:border-primary/45"
                  }`}
                >
                  <input
                    type="radio"
                    name="shipping_address_choice"
                    checked={selected}
                    onChange={() => onSelectAddress(addr.id)}
                    className="sr-only"
                  />
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold">
                          {addr.label}
                        </span>
                        {addr.isDefault && (
                          <span className="badge badge-soft badge-primary badge-xs font-bold">
                            Utama
                          </span>
                        )}
                      </div>
                      {selected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-content">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-bold text-base-content/85">
                      {addr.recipientName} &bull; {addr.phone}
                    </p>
                    <p className="text-xs leading-relaxed text-base-content/65">
                      {formatAddressDisplay(addr)}
                    </p>
                  </div>

                  {addr.mapsUrl && (
                    <a
                      href={addr.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <MapPin className="h-3 w-3" />
                      Titik Google Maps
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </label>
              );
            })}

            <label
              className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 transition-all ${
                selectedAddressId === "manual"
                  ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                  : "border-dashed border-base-300 bg-base-200/40 hover:border-primary/45"
              }`}
            >
              <input
                type="radio"
                name="shipping_address_choice"
                checked={selectedAddressId === "manual"}
                onChange={() => onSelectAddress("manual")}
                className="sr-only"
              />
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-base-200 text-primary">
                  <MapPin className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="text-sm font-bold">Alamat Pengiriman Lain</p>
                  <p className="text-xs text-base-content/60">
                    Ketik alamat tujuan secara manual
                  </p>
                </div>
              </div>
              {selectedAddressId === "manual" && (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </label>
          </div>
        )}

        {selectedAddressId === "manual" && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-base-content/70">
                Provinsi Tujuan (untuk perhitungan ongkir)
              </label>
              <select
                value={manualProvince}
                onChange={(e) => onChangeManualProvince(e.target.value)}
                className="select select-bordered select-sm h-10 w-full rounded-xl bg-base-200/40 text-sm focus:bg-base-100 sm:max-w-xs"
              >
                {INDONESIA_PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-base-content/70">
                Detail Alamat Lengkap (Nama jalan, nomor rumah, kecamatan, kota,
                kode pos)
              </label>
              <textarea
                rows={3}
                value={shippingAddress}
                onChange={(e) => onChangeShippingAddress(e.target.value)}
                placeholder="Contoh: Jl. Merdeka No. 10, RT 02/RW 04, Kec. Menteng, Jakarta Pusat 10310"
                className="textarea textarea-bordered w-full rounded-2xl bg-base-200/40 text-sm focus:bg-base-100"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
