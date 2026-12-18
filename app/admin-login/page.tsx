"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

export default function AdminLoginPage() {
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
    <div className="flex min-h-screen items-center justify-center bg-base-200 px-4 py-12">
      <div className="card card-border w-full max-w-md bg-base-100 shadow-sm">
        <div className="card-body p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-box bg-neutral text-neutral-content shadow-sm">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold">Admin Console</h1>
            <p className="mt-1 text-sm text-base-content/60">
              Masuk dengan akun administrator {settings.storeName}
            </p>
          </div>

          {errorMsg && (
            <div className="alert alert-error alert-soft mb-4 text-sm font-medium">
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Username atau Email Admin</legend>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin atau admin@tokosedia.com"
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
              className="btn btn-neutral btn-block mt-2"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-xs" />
                  Memproses...
                </>
              ) : (
                "Masuk ke Admin Panel"
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-base-content/60">
            <Link
              href="/"
              className="link link-hover text-xs text-base-content/50"
            >
              &larr; Kembali ke Storefront
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
