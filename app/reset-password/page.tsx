"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!token) {
      setErrorMsg("Token reset password tidak ditemukan pada tautan.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message ?? "Gagal mengatur ulang password");
        return;
      }
      setDone(true);
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan");
    } finally {
      setLoading(false);
    }
  };

  return (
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
          Atur Password Baru
        </h1>
        <p className="mt-1.5 text-sm text-base-content/60">
          Buat password baru minimal 8 karakter dengan huruf besar dan angka.
        </p>
      </div>

      {done ? (
        <div className="space-y-4 rounded-2xl border border-success/35 bg-success/10 p-5 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-base-content">
              Password Berhasil Diperbarui
            </h2>
            <p className="text-xs text-base-content/70">
              Seluruh sesi lama telah dicabut demi keamanan akun Anda. Silakan
              masuk dengan password baru.
            </p>
          </div>
          <Link
            href="/login"
            className="btn btn-primary btn-sm rounded-full px-6 font-bold"
          >
            Masuk Sekarang
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="alert alert-error alert-soft rounded-2xl text-sm font-semibold">
              <span>{errorMsg}</span>
            </div>
          )}

          {!token && (
            <div className="alert alert-warning alert-soft rounded-2xl text-xs font-semibold">
              <span>
                Token tidak ditemukan. Ajukan permintaan baru di halaman Lupa
                Password.
              </span>
            </div>
          )}

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Password Baru
            </legend>
            <label className="input input-bordered flex h-11.5 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
              <Lock className="h-4 w-4 shrink-0 text-base-content/45" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter, 1 huruf besar & angka"
                className="w-full min-w-0 grow"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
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

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Konfirmasi Password Baru
            </legend>
            <label className="input input-bordered flex h-11.5 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
              <Lock className="h-4 w-4 shrink-0 text-base-content/45" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ketik ulang password baru"
                className="w-full min-w-0 grow"
              />
            </label>
          </fieldset>

          <button
            type="submit"
            disabled={loading || !token}
            className="btn btn-primary h-11.5 w-full rounded-xl font-bold shadow-sm"
          >
            {loading ? "Menyimpan..." : "Simpan Password Baru"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-base-200 px-4 py-12">
      <Suspense
        fallback={
          <div className="skeleton h-80 w-full max-w-md rounded-3xl" />
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
