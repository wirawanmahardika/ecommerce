"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

export default function SignupPage() {
  const router = useRouter();
  const { settings } = useStoreSettings();
  const [fullname, setFullname] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullname,
          username,
          email,
          whatsappNumber,
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message ?? "Pendaftaran gagal");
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
            <span>Gabung Member {settings.storeName}</span>
          </div>

          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">
            Satu akun untuk checkout instan, buku alamat, dan ulasan
            terverifikasi.
          </h2>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-content/12 bg-neutral-content/6 p-3.5">
              <CreditCard className="h-5 w-5 shrink-0 text-accent" />
              <span className="text-xs font-semibold">
                COD, Transfer &amp; QRIS
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-neutral-content/12 bg-neutral-content/6 p-3.5">
              <ShieldCheck className="h-5 w-5 shrink-0 text-success" />
              <span className="text-xs font-semibold">
                Privasi &amp; Data Terlindungi
              </span>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-neutral-content/45">
          &copy; 2026 {settings.storeName}. Mulai pengalaman belanja terbaikmu.
        </p>
      </div>

      {/* Right Focused Registration Form */}
      <div className="flex flex-col justify-center bg-base-200/60 px-4 py-10 sm:px-8 lg:col-span-6 lg:bg-base-100 lg:px-16">
        <div className="mx-auto w-full max-w-md space-y-5 rounded-3xl border border-base-300/80 bg-base-100 p-7 shadow-sm lg:border-none lg:p-0 lg:shadow-none">
          <div>
            <Link
              href="/"
              className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold text-base-content/55 transition hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Storefront
            </Link>

            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Buat Akun Baru
            </h1>
            <p className="mt-1 text-sm text-base-content/60">
              Lengkapi data singkat di bawah untuk mulai berbelanja
            </p>
          </div>

          {errorMsg && (
            <div className="alert alert-error alert-soft rounded-2xl text-sm font-semibold">
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Nama Lengkap
              </legend>
              <label className="input input-bordered flex h-11 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
                <User className="h-4 w-4 shrink-0 text-base-content/45" />
                <input
                  type="text"
                  required
                  value={fullname}
                  onChange={(e) => setFullname(e.target.value)}
                  placeholder="Wirawan Mahardika"
                  className="w-full min-w-0 grow"
                />
              </label>
            </fieldset>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Username
                </legend>
                <label className="input input-bordered flex h-11 w-full items-center gap-2 rounded-xl bg-base-200/45 focus-within:bg-base-100">
                  <AtSign className="h-4 w-4 shrink-0 text-base-content/45" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="dika123"
                    className="w-full min-w-0 grow"
                  />
                </label>
              </fieldset>

              <fieldset className="fieldset">
                <legend className="fieldset-legend text-xs font-bold">
                  Email
                </legend>
                <label className="input input-bordered flex h-11 w-full items-center gap-2 rounded-xl bg-base-200/45 focus-within:bg-base-100">
                  <Mail className="h-4 w-4 shrink-0 text-base-content/45" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full min-w-0 grow"
                  />
                </label>
              </fieldset>
            </div>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Nomor WhatsApp
              </legend>
              <label className="input input-bordered flex h-11 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
                <MessageCircle className="h-4 w-4 shrink-0 text-base-content/45" />
                <input
                  type="tel"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="081234567890 atau 6281234567890"
                  className="w-full min-w-0 grow"
                />
              </label>
              <p className="label text-[11px] text-base-content/55">
                Digunakan untuk verifikasi OTP WhatsApp &amp; keamanan akun.
              </p>
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Password
              </legend>
              <label className="input input-bordered flex h-11 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
                <Lock className="h-4 w-4 shrink-0 text-base-content/45" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 karakter, huruf besar & angka"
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
                  Membuat Akun...
                </>
              ) : (
                <>
                  Daftar Sekarang
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="border-t border-base-200 pt-4 text-center text-sm text-base-content/65">
            Sudah memiliki akun?{" "}
            <Link
              href="/login"
              className="font-bold text-primary hover:underline"
            >
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
