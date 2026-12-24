"use client";

import type { Dispatch, SetStateAction } from "react";
import { Image as ImageIcon, Sparkles } from "lucide-react";
import type { StoreSettingsData } from "@/src/shared/lib/store-settings";

interface HeroSettingsSectionProps {
  form: StoreSettingsData;
  setForm: Dispatch<SetStateAction<StoreSettingsData>>;
  uploadingField: "logoUrl" | "heroImageUrl" | "qrisImageUrl" | null;
  onUploadImage: (
    field: "logoUrl" | "heroImageUrl" | "qrisImageUrl",
    file: File
  ) => void;
}

export default function HeroSettingsSection({
  form,
  setForm,
  uploadingField,
  onUploadImage,
}: HeroSettingsSectionProps) {
  return (
    <section className="card card-border bg-base-100 shadow-sm">
      <div className="card-body gap-5 p-6">
        <div className="flex items-center gap-2.5 border-b border-base-200 pb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-box bg-accent/15 text-accent">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold">Tampilan Beranda (Hero)</h2>
            <p className="text-xs text-base-content/60">
              Ubah teks dan gambar banner utama pada halaman depan toko.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Badge Promo Hero</legend>
            <input
              type="text"
              maxLength={120}
              value={form.heroBadge}
              onChange={(e) =>
                setForm((p) => ({ ...p, heroBadge: e.target.value }))
              }
              placeholder="Koleksi Fashion Terbaru 2026"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">Judul Hero *</legend>
            <input
              type="text"
              required
              maxLength={160}
              value={form.heroTitle}
              onChange={(e) =>
                setForm((p) => ({ ...p, heroTitle: e.target.value }))
              }
              placeholder="Temukan Gaya Fashion Impianmu"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset md:col-span-2">
            <legend className="fieldset-legend">Subjudul Hero</legend>
            <textarea
              rows={2}
              maxLength={500}
              value={form.heroSubtitle}
              onChange={(e) =>
                setForm((p) => ({ ...p, heroSubtitle: e.target.value }))
              }
              placeholder="Deskripsi singkat di bawah judul utama..."
              className="textarea textarea-bordered w-full"
            />
          </fieldset>

          <div className="md:col-span-2">
            <label className="label text-xs font-semibold text-base-content">
              Gambar Hero Beranda
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-4 rounded-box border border-base-300 bg-base-200/40 p-4">
              <img
                src={form.heroImageUrl || "/img/hero-fashion.png"}
                alt="Preview Hero"
                className="h-24 w-24 rounded-box border border-base-300 bg-base-100 object-contain p-1"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn btn-outline btn-sm gap-2">
                  <ImageIcon className="h-4 w-4" />
                  {uploadingField === "heroImageUrl"
                    ? "Mengunggah..."
                    : "Unggah Gambar Hero"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingField !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onUploadImage("heroImageUrl", file);
                      e.target.value = "";
                    }}
                  />
                </label>
                {form.heroImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({ ...p, heroImageUrl: null }))
                    }
                    className="btn btn-ghost btn-sm text-error"
                  >
                    Gunakan Gambar Default
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
