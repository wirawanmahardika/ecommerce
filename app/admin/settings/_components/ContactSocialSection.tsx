"use client";

import type { Dispatch, SetStateAction } from "react";
import { Phone } from "lucide-react";
import type { StoreSettingsData } from "@/src/shared/lib/store-settings";

interface ContactSocialSectionProps {
  form: StoreSettingsData;
  setForm: Dispatch<SetStateAction<StoreSettingsData>>;
}

export default function ContactSocialSection({
  form,
  setForm,
}: ContactSocialSectionProps) {
  return (
    <section className="card card-border bg-base-100 shadow-sm">
      <div className="card-body gap-5 p-6">
        <div className="flex items-center gap-2.5 border-b border-base-200 pb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-box bg-info/10 text-info">
            <Phone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold">Kontak &amp; Media Sosial</h2>
            <p className="text-xs text-base-content/60">
              Informasi kontak pemilik yang tampil di footer storefront.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Email Kontak</legend>
            <input
              type="email"
              maxLength={160}
              value={form.contactEmail}
              onChange={(e) =>
                setForm((p) => ({ ...p, contactEmail: e.target.value }))
              }
              placeholder="support@tokoanda.com"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">Nomor Telepon</legend>
            <input
              type="text"
              maxLength={40}
              value={form.contactPhone}
              onChange={(e) =>
                setForm((p) => ({ ...p, contactPhone: e.target.value }))
              }
              placeholder="+62 812-3456-7890"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">
              Nomor WhatsApp (Opsional)
            </legend>
            <input
              type="text"
              maxLength={40}
              value={form.whatsappNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, whatsappNumber: e.target.value }))
              }
              placeholder="6281234567890"
              className="input input-bordered w-full"
            />
            <p className="label text-xs text-base-content/55">
              Jika diisi, tautan chat WhatsApp otomatis muncul di footer.
            </p>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">
              Alamat Toko (Opsional)
            </legend>
            <input
              type="text"
              maxLength={500}
              value={form.storeAddress}
              onChange={(e) =>
                setForm((p) => ({ ...p, storeAddress: e.target.value }))
              }
              placeholder="Jl. Sudirman No. 10, Jakarta"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">
              URL Instagram (Opsional)
            </legend>
            <input
              type="url"
              maxLength={500}
              value={form.instagramUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, instagramUrl: e.target.value }))
              }
              placeholder="https://instagram.com/tokoanda"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">URL TikTok (Opsional)</legend>
            <input
              type="url"
              maxLength={500}
              value={form.tiktokUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, tiktokUrl: e.target.value }))
              }
              placeholder="https://tiktok.com/@tokoanda"
              className="input input-bordered w-full"
            />
          </fieldset>
        </div>
      </div>
    </section>
  );
}
