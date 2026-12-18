"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from "lucide-react";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

export default function ForgotPasswordPage() {
  const { settings } = useStoreSettings();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setDevResetUrl(null);
    try {
      const res = await fetch("/api/auth/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message ?? "Gagal memproses permintaan");
        return;
      }
      setSuccessMsg(
        json.message ??
          "Jika email terdaftar, instruksi reset password telah dikirim."
      );
      if (json.data?.devActionUrl) {
        setDevResetUrl(json.data.devActionUrl);
      }
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-200 px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-3xl border border-base-300/85 bg-base-100 p-7 shadow-sm sm:p-8">
        <div>
          <Link
            href="/login"
            className="mb-5 inline-flex items-center gap-1.5 text-xs font-bold text-base-content/55 transition hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Login
          </Link>

          <h1 className="text-2xl font-extrabold tracking-tight">
            Lupa Password?
          </h1>
          <p className="mt-1.5 text-sm text-base-content/60">
            Masukkan alamat email yang terdaftar di{" "}
            <span className="font-semibold text-base-content">
              {settings.storeName}
            </span>{" "}
            untuk menerima tautan pengaturan ulang password.
          </p>
        </div>

        {errorMsg && (
          <div className="alert alert-error alert-soft rounded-2xl text-sm font-semibold">
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="space-y-3 rounded-2xl border border-success/35 bg-success/10 p-4 text-sm text-success">
            <div className="flex items-start gap-2.5 font-semibold">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
            {devResetUrl && (
              <div className="rounded-xl border border-base-300 bg-base-100 p-3 text-xs text-base-content">
                <p className="font-bold text-base-content/70">
                  Mode Pengembangan (tanpa SMTP/Resend):
                </p>
                <Link
                  href={devResetUrl}
                  className="btn btn-primary btn-xs mt-2 rounded-full font-bold"
                >
                  Buka Halaman Reset Password
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Alamat Email
            </legend>
            <label className="input input-bordered flex h-11.5 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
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

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary h-11.5 w-full rounded-xl font-bold shadow-sm"
          >
            {loading ? (
              <>
                <span className="loading loading-spinner loading-xs" />
                Mengirim...
              </>
            ) : (
              <>
                Kirim Tautan Reset Password
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
