"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Building2,
  Image as ImageIcon,
  Phone,
  Plus,
  QrCode,
  Save,
  Sparkles,
  Store,
  Trash2,
  Truck,
  Upload,
} from "lucide-react";
import {
  SHIPPING_ZONE_LABELS,
  type ShippingZoneId,
} from "@/src/shared/lib/shipping";
import {
  DEFAULT_STORE_SETTINGS,
  type BankAccountSetting,
  type StoreSettingsData,
} from "@/src/shared/lib/store-settings";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import { useToast } from "@/src/shared/ui/ToastProvider";

type UploadTarget = "logoUrl" | "heroImageUrl" | "qrisImageUrl";

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const { setSettingsData } = useStoreSettings();

  const [form, setForm] = useState<StoreSettingsData>(DEFAULT_STORE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<UploadTarget | null>(
    null
  );

  useEffect(() => {
    let active = true;
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.data) {
          setForm(json.data);
        }
      })
      .catch(() => {
        if (active) toast("Gagal memuat pengaturan toko", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [toast]);

  const handleUploadImage = async (field: UploadTarget, file: File) => {
    setUploadingField(field);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "store");

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal mengunggah gambar", "error");
        return;
      }

      setForm((prev) => ({
        ...prev,
        [field]: json.data.url,
      }));
      toast("Gambar berhasil diunggah. Klik Simpan Pengaturan untuk menerapkan.", "info");
    } catch {
      toast("Terjadi kesalahan jaringan saat mengunggah gambar", "error");
    } finally {
      setUploadingField(null);
    }
  };

  const handleBankChange = (
    index: number,
    key: keyof BankAccountSetting,
    value: string
  ) => {
    setForm((prev) => {
      const next = [...prev.bankAccounts];
      next[index] = { ...next[index], [key]: value };
      return { ...prev, bankAccounts: next };
    });
  };

  const handleAddBank = () => {
    if (form.bankAccounts.length >= 10) {
      toast("Maksimal 10 rekening bank", "info");
      return;
    }
    setForm((prev) => ({
      ...prev,
      bankAccounts: [
        ...prev.bankAccounts,
        { bankName: "", accountNumber: "", accountHolder: prev.storeName },
      ],
    }));
  };

  const handleRemoveBank = (index: number) => {
    setForm((prev) => ({
      ...prev,
      bankAccounts: prev.bankAccounts.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menyimpan pengaturan toko", "error");
        return;
      }

      setForm(json.data);
      setSettingsData(json.data);
      toast("Pengaturan toko berhasil disimpan", "success");
    } catch {
      toast("Terjadi kesalahan jaringan saat menyimpan", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-base-content">
            Pengaturan Toko
          </h1>
          <p className="mt-1 text-sm text-base-content/60">
            Sesuaikan identitas toko, kontak pemilik, tampilan beranda, ongkos
            kirim, serta rekening pembayaran.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary gap-2 shadow-sm"
        >
          {saving ? (
            <span className="loading loading-spinner loading-xs" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Simpan Pengaturan
        </button>
      </div>

      {/* 1. Identitas Toko */}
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
                        if (file) handleUploadImage("logoUrl", file);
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

      {/* 2. Kontak & Media Sosial */}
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

      {/* 3. Tampilan Beranda (Hero) */}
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
                        if (file) handleUploadImage("heroImageUrl", file);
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

      {/* 4. Pengiriman & Pembayaran */}
      <section className="card card-border bg-base-100 shadow-sm">
        <div className="card-body gap-6 p-6">
          <div className="flex items-center gap-2.5 border-b border-base-200 pb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-box bg-success/10 text-success">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                Pengiriman &amp; Pembayaran
              </h2>
              <p className="text-xs text-base-content/60">
                Ongkos kirim berlaku otomatis saat checkout &amp; pembuatan
                pesanan. Rekening &amp; QRIS tampil pada instruksi pembayaran.
              </p>
            </div>
          </div>

          <div className="space-y-4">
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
                  Berlaku untuk layanan Hemat &amp; Reguler. Isi 0 untuk
                  menonaktifkan promo gratis ongkir.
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
                  Pesanan belum dibayar otomatis dibatalkan &amp; stok kembali
                  setelah batas ini (1–168 jam).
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
                  Pesanan berstatus tiba (delivered) otomatis selesai jika tidak
                  ada komplain/retur (1–30 hari).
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
                  Pembeli dapat mengajukan retur/refund maksimal sekian hari
                  setelah pesanan diterima (1–60 hari).
                </p>
              </fieldset>
            </div>

            <div className="rounded-box border border-base-300 bg-base-200/35 p-4 space-y-3">
              <div>
                <h3 className="text-sm font-bold">
                  Tarif Ongkir Dasar per Kilogram (Zona Wilayah)
                </h3>
                <p className="text-xs text-base-content/60">
                  Tarif dasar untuk layanan Reguler per kg. Layanan Hemat
                  otomatis 0,8&times; dan Express 1,6&times; dari tarif zona.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {(
                  Object.keys(SHIPPING_ZONE_LABELS) as ShippingZoneId[]
                ).map((zoneId) => (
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
                        const nextRate = Math.max(
                          0,
                          Number(e.target.value) || 0
                        );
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
                ))}
              </div>
            </div>
          </div>

          {/* Bank Accounts */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-info" />
                <h3 className="text-sm font-bold">Rekening Transfer Bank</h3>
              </div>
              <button
                type="button"
                onClick={handleAddBank}
                className="btn btn-outline btn-xs gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Rekening
              </button>
            </div>

            {form.bankAccounts.length === 0 ? (
              <p className="rounded-box border border-dashed border-base-300 p-4 text-center text-xs text-base-content/60">
                Belum ada rekening bank. Klik &quot;Tambah Rekening&quot; untuk
                menambahkan instruksi transfer.
              </p>
            ) : (
              <div className="space-y-3">
                {form.bankAccounts.map((acc, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-3 rounded-box border border-base-300 bg-base-200/30 p-3 md:grid-cols-12 md:items-end"
                  >
                    <fieldset className="fieldset md:col-span-3">
                      <legend className="fieldset-legend text-xs">
                        Nama Bank *
                      </legend>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={acc.bankName}
                        onChange={(e) =>
                          handleBankChange(idx, "bankName", e.target.value)
                        }
                        placeholder="BCA / Mandiri / BRI"
                        className="input input-bordered input-sm w-full"
                      />
                    </fieldset>
                    <fieldset className="fieldset md:col-span-4">
                      <legend className="fieldset-legend text-xs">
                        Nomor Rekening *
                      </legend>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={acc.accountNumber}
                        onChange={(e) =>
                          handleBankChange(idx, "accountNumber", e.target.value)
                        }
                        placeholder="1234-5678-90"
                        className="input input-bordered input-sm w-full font-mono"
                      />
                    </fieldset>
                    <fieldset className="fieldset md:col-span-4">
                      <legend className="fieldset-legend text-xs">
                        Atas Nama *
                      </legend>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={acc.accountHolder}
                        onChange={(e) =>
                          handleBankChange(idx, "accountHolder", e.target.value)
                        }
                        placeholder="Nama Pemilik Rekening"
                        className="input input-bordered input-sm w-full"
                      />
                    </fieldset>
                    <div className="flex justify-end md:col-span-1">
                      <button
                        type="button"
                        onClick={() => handleRemoveBank(idx)}
                        className="btn btn-ghost btn-square btn-sm text-error hover:bg-error/10"
                        title="Hapus rekening"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* QRIS */}
          <div className="space-y-4 border-t border-base-200 pt-4">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-secondary" />
              <h3 className="text-sm font-bold">Pembayaran QRIS</h3>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <fieldset className="fieldset">
                <legend className="fieldset-legend">Nama Merchant QRIS</legend>
                <input
                  type="text"
                  maxLength={160}
                  value={form.qrisMerchantName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, qrisMerchantName: e.target.value }))
                  }
                  placeholder="TokoSedia Official"
                  className="input input-bordered w-full"
                />
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend">NMID QRIS</legend>
                <input
                  type="text"
                  maxLength={80}
                  value={form.qrisNmid}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, qrisNmid: e.target.value }))
                  }
                  placeholder="ID1026001234567"
                  className="input input-bordered w-full font-mono"
                />
              </fieldset>

              <div className="md:col-span-2">
                <label className="label text-xs font-semibold text-base-content">
                  Gambar Barcode QRIS (Opsional)
                </label>
                <div className="mt-1 flex flex-wrap items-center gap-4 rounded-box border border-base-300 bg-base-200/40 p-4">
                  {form.qrisImageUrl ? (
                    <img
                      src={form.qrisImageUrl}
                      alt="QRIS Merchant"
                      className="h-28 w-28 rounded-box border border-base-300 bg-white object-contain p-1.5"
                    />
                  ) : (
                    <div className="flex h-28 w-28 flex-col items-center justify-center rounded-box border border-dashed border-base-300 bg-base-100 text-xs text-base-content/40">
                      <QrCode className="h-8 w-8" />
                      <span className="mt-1">Belum ada</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="btn btn-outline btn-sm gap-2">
                      <Upload className="h-4 w-4" />
                      {uploadingField === "qrisImageUrl"
                        ? "Mengunggah..."
                        : "Unggah Gambar QRIS"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingField !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadImage("qrisImageUrl", file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {form.qrisImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, qrisImageUrl: null }))
                        }
                        className="btn btn-ghost btn-sm text-error"
                      >
                        Hapus QRIS
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary btn-wide gap-2 shadow-sm"
        >
          {saving ? (
            <span className="loading loading-spinner loading-xs" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Simpan Pengaturan
        </button>
      </div>
    </form>
  );
}
