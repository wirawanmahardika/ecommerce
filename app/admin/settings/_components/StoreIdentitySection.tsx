"use client";

import type { Dispatch, SetStateAction } from "react";
import { Store, Upload } from "lucide-react";
import type { StoreSettingsData } from "@/src/shared/lib/store-settings";

interface StoreIdentitySectionProps {
  form: StoreSettingsData;
  setForm: Dispatch<SetStateAction<StoreSettingsData>>;
  uploadingField: "logoUrl" | "heroImageUrl" | "qrisImageUrl" | null;
  onUploadImage: (
    field: "logoUrl" | "heroImageUrl" | "qrisImageUrl",
    file: File
  ) => void;
}

export default function StoreIdentitySection({
  form,
  setForm,
  uploadingField,
  onUploadImage,
}: StoreIdentitySectionProps) {
  return (
    <section className="card card-border bg-base-100 shadow-sm">
      <div className="card-body gap-5 p-6">
        <div className="flex items-center gap-2.5 border-b border-base-200 pb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-box bg-primary/10 text-primary">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold">Identitas Toko</h2>
            <p className="text-xs text-base-content/60">
              Ditampilkan di navbar, footer, halaman login, dan judul tab
              browser.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <fieldset className="fieldset">
            <legend className="fieldset-legend">Nama Toko *</legend>
            <input
              type="text"
              required
              maxLength={120}
              value={form.storeName}
              onChange={(e) =>
                setForm((p) => ({ ...p, storeName: e.target.value }))
              }
              placeholder="Contoh: TokoSedia"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend">Tagline Toko</legend>
            <input
              type="text"
              maxLength={160}
              value={form.storeTagline}
              onChange={(e) =>
                setForm((p) => ({ ...p, storeTagline: e.target.value }))
              }
              placeholder="Contoh: Fashion & E-Commerce"
              className="input input-bordered w-full"
            />
          </fieldset>

          <fieldset className="fieldset md:col-span-2">
            <legend className="fieldset-legend">Deskripsi Singkat Toko</legend>
            <textarea
              rows={3}
              maxLength={1000}
              value={form.storeDescription}
              onChange={(e) =>
                setForm((p) => ({ ...p, storeDescription: e.target.value }))
              }
              placeholder="Deskripsi toko yang tampil di bagian footer..."
              className="textarea textarea-bordered w-full"
            />
          </fieldset>

          <div className="md:col-span-2">
            <label className="label text-xs font-semibold text-base-content">
              Logo Toko
            </label>
            <div className="mt-1 flex flex-wrap items-center gap-4 rounded-box border border-base-300 bg-base-200/40 p-4">
              <img
                src={form.logoUrl || "/logo.svg"}
                alt="Preview Logo"
                className="h-14 w-14 rounded-box border border-base-300 bg-base-100 object-cover p-1"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn btn-outline btn-sm gap-2">
                  <Upload className="h-4 w-4" />
                  {uploadingField === "logoUrl"
                    ? "Mengunggah..."
                    : "Unggah Logo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingField !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onUploadImage("logoUrl", file);
                      e.target.value = "";
                    }}
                  />
                </label>
                {form.logoUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, logoUrl: null }))}
                    className="btn btn-ghost btn-sm text-error"
                  >
                    Gunakan Logo Default
                  </button>
                )}
              </div>
              <p className="w-full text-xs text-base-content/55">
                Format JPG/PNG/WebP/GIF, maksimal 5 MB. Disarankan rasio 1:1.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
