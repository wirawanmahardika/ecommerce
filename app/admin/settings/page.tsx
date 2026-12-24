"use client";

import { FormEvent, useEffect, useState } from "react";
import { Save } from "lucide-react";
import {
  DEFAULT_STORE_SETTINGS,
  type BankAccountSetting,
  type StoreSettingsData,
} from "@/src/shared/lib/store-settings";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import { useToast } from "@/src/shared/ui/ToastProvider";
import StoreIdentitySection from "./_components/StoreIdentitySection";
import ContactSocialSection from "./_components/ContactSocialSection";
import HeroSettingsSection from "./_components/HeroSettingsSection";
import ShippingPoliciesSection from "./_components/ShippingPoliciesSection";
import PaymentMethodsSection from "./_components/PaymentMethodsSection";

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
      toast(
        "Gambar berhasil diunggah. Klik Simpan Pengaturan untuk menerapkan.",
        "info"
      );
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

      <StoreIdentitySection
        form={form}
        setForm={setForm}
        uploadingField={uploadingField}
        onUploadImage={handleUploadImage}
      />

      <ContactSocialSection form={form} setForm={setForm} />

      <HeroSettingsSection
        form={form}
        setForm={setForm}
        uploadingField={uploadingField}
        onUploadImage={handleUploadImage}
      />

      <section className="card card-border bg-base-100 shadow-sm">
        <div className="card-body gap-6 p-6">
          <ShippingPoliciesSection form={form} setForm={setForm} />
          <PaymentMethodsSection
            form={form}
            setForm={setForm}
            uploadingField={uploadingField}
            onUploadImage={handleUploadImage}
            onAddBank={handleAddBank}
            onRemoveBank={handleRemoveBank}
            onBankChange={handleBankChange}
          />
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
