"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

export default function LoginPage() {
  const router = useRouter();
  const { settings } = useStoreSettings();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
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
    <div className="flex min-h-screen items-center justify-center bg-base-200 px-4 py-12">
      <div className="card card-border w-full max-w-md bg-base-100 shadow-sm">
        <div className="card-body p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <img
              src={settings.logoUrl || "/logo.svg"}
              alt={settings.storeName}
              className="mb-3 h-12 w-12 rounded-box object-cover shadow-sm"
            />
            <h1 className="text-2xl font-bold">Masuk ke {settings.storeName}</h1>
            <p className="mt-1 text-sm text-base-content/60">
              Gunakan username atau email Anda
            </p>
          </div>

          {errorMsg && (
            <div className="alert alert-error alert-soft mb-4 text-sm font-medium">
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Username atau Email</legend>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="dika123 atau email@contoh.com"
                className="input input-bordered w-full"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">Password</legend>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input input-bordered w-full"
              />
            </fieldset>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary btn-block mt-2"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-xs" />
                  Memproses...
                </>
              ) : (
                "Masuk"
              )}
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center text-sm text-base-content/60">
            <p>
              Belum punya akun?{" "}
              <Link href="/signup" className="link link-primary font-semibold">
                Daftar di sini
              </Link>
            </p>
            <p>
              <Link
                href="/"
                className="link link-hover text-xs text-base-content/50"
              >
                &larr; Kembali ke Beranda
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
