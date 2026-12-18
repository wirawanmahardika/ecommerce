"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
} from "lucide-react";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

export default function AdminLoginPage() {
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
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.message ?? "Login admin gagal");
      } else {
        router.push("/admin");
      }
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral px-4 py-12">
      <div className="pointer-events-none absolute -top-28 left-1/4 h-96 w-96 rounded-full bg-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute right-1/4 -bottom-28 h-80 w-80 rounded-full bg-accent/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-base-300/90 bg-base-100 p-8 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-13 w-13 items-center justify-center rounded-2xl bg-neutral text-neutral-content shadow-md">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-primary">
            {settings.storeName} Workspace
          </span>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight">
            Admin Console
          </h1>
          <p className="mt-1 text-xs text-base-content/60">
            Otorisasi khusus pengelola katalog, pesanan, dan pembayaran
          </p>
        </div>

        {errorMsg && (
          <div className="alert alert-error alert-soft mb-4 rounded-2xl text-sm font-semibold">
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Username atau Email Admin
            </legend>
            <label className="input input-bordered flex h-11.5 w-full items-center gap-2.5 rounded-xl bg-base-200/45 focus-within:bg-base-100">
              <User className="h-4 w-4 shrink-0 text-base-content/45" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin atau admin@tokosedia.com"
                className="w-full min-w-0 grow"
              />
            </label>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Password
            </legend>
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
            className="btn btn-neutral mt-2 h-11.5 w-full rounded-xl font-bold shadow-md"
          >
            {loading ? (
              <>
                <span className="loading loading-spinner loading-xs" />
                Memverifikasi...
              </>
            ) : (
              <>
                Masuk ke Admin Console
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-base-200 pt-4 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-base-content/55 transition hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
