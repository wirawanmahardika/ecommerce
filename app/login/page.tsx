"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  Lock,
  Sparkles,
  Truck,
  User,
} from "lucide-react";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

export default function LoginPage() {
  const router = useRouter();
  const { settings } = useStoreSettings();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message ?? "Login gagal");
      } else if (!json.data?.whatsappNumber) {
        router.push("/profile?tab=account&complete_whatsapp=1");
      } else {
        router.push("/");
      }
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-base-100 lg:grid-cols-12">
      {/* Left Editorial Brand Showcase */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-neutral via-stone-900 to-neutral p-12 text-neutral-content lg:col-span-6 lg:flex">
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-96 w-96 rounded-full bg-accent/15 blur-3xl" />

        <div className="relative z-10">
          <Link href="/" className="inline-flex items-center gap-3">
            <img
              src={settings.logoUrl || "/logo.svg"}
              alt={settings.storeName}
              className="h-11 w-11 rounded-2xl border border-neutral-content/15 object-cover shadow-md"
            />
            <div>
              <span className="block text-xl font-extrabold tracking-tight">
                {settings.storeName}
              </span>
              <span className="block text-xs text-neutral-content/60">
                {settings.storeTagline}
              </span>
            </div>
          </Link>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-content/15 bg-neutral-content/10 px-3.5 py-1.5 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            <span>Selamat Datang Kembali</span>
          </div>

          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">
            Akses keranjang, lacak pesanan, dan nikmati promo eksklusif member.
          </h2>

          <p className="text-sm leading-relaxed text-neutral-content/75">
            {settings.storeDescription}
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-content/12 bg-neutral-content/6 p-3.5">
              <BadgeCheck className="h-5 w-5 shrink-0 text-success" />
              <span className="text-xs font-semibold">
                Produk 100% Original
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-content/12 bg-neutral-content/6 p-3.5">
              <Truck className="h-5 w-5 shrink-0 text-primary" />
              <span className="text-xs font-semibold">
                Lacak Resi Real-Time
              </span>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-neutral-content/45">
          &copy; 2026 {settings.storeName}. Pengalaman belanja modern &amp;
          aman.
        </p>
      </div>

      {/* Right Focused Auth Form */}
      <div className="flex flex-col justify-center bg-base-200/60 px-4 py-10 sm:px-8 lg:col-span-6 lg:bg-base-100 lg:px-16">
        <div className="mx-auto w-full max-w-md space-y-6 rounded-3xl border border-base-300/80 bg-base-100 p-7 shadow-sm lg:border-none lg:p-0 lg:shadow-none">
          <div>
            <Link
              href="/"
              className="mb-6 inline-flex items-center gap-1.5 text-xs font-bold text-base-content/55 transition hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Storefront
            </Link>

            <div className="flex items-center gap-3 lg:hidden">
              <img
                src={settings.logoUrl || "/logo.svg"}
                alt={settings.storeName}
                className="mb-4 h-11 w-11 rounded-2xl object-cover shadow-xs"
              />
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Masuk ke Akun Anda
            </h1>
            <p className="mt-1.5 text-sm text-base-content/60">
              Gunakan username, alamat email, atau nomor WhatsApp terdaftar di{" "}
              <span className="font-semibold text-base-content">
                {settings.storeName}
              </span>
            </p>
          </div>

          {errorMsg && (
            <div className="alert alert-error alert-soft rounded-2xl text-sm font-semibold">
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Username, Email, atau WhatsApp
              </legend>
              <label className="input input-bordered flex h-11.5 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
                <User className="h-4 w-4 shrink-0 text-base-content/45" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="dika123, nama@email.com, atau 0812..."
                  className="w-full min-w-0 grow"
                />
              </label>
            </fieldset>

            <fieldset className="fieldset">
              <div className="flex items-center justify-between">
                <legend className="fieldset-legend text-xs font-bold">
                  Password
                </legend>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Lupa password?
                </Link>
              </div>
              <label className="input input-bordered flex h-11.5 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
                <Lock className="h-4 w-4 shrink-0 text-base-content/45" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-w-0 grow"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Tampilkan password"
                  className="text-base-content/45 hover:text-base-content"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </label>
            </fieldset>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary mt-2 h-11.5 w-full rounded-xl font-bold shadow-md shadow-primary/20"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-xs" />
                  Memproses...
                </>
              ) : (
                <>
                  Masuk Sekarang
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="border-t border-base-200 pt-5 text-center text-sm text-base-content/65">
            Belum memiliki akun?{" "}
            <Link
              href="/signup"
              className="font-bold text-primary hover:underline"
            >
              Daftar akun baru
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
