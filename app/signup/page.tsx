"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

export default function SignupPage() {
  const router = useRouter();
  const { settings } = useStoreSettings();
  const [fullname, setFullname] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        body: JSON.stringify({ fullname, username, email, password }),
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
    <div className="flex min-h-screen items-center justify-center bg-base-200 px-4 py-12">
      <div className="card card-border w-full max-w-md bg-base-100 shadow-sm">
        <div className="card-body p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <img
              src={settings.logoUrl || "/logo.svg"}
              alt={settings.storeName}
              className="mb-3 h-12 w-12 rounded-box object-cover shadow-sm"
            />
            <h1 className="text-2xl font-bold">Buat Akun {settings.storeName}</h1>
            <p className="mt-1 text-sm text-base-content/60">
              Mulai belanja fashion favorit Anda
            </p>
          </div>

          {errorMsg && (
            <div className="alert alert-error alert-soft mb-4 text-sm font-medium">
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Nama Lengkap</legend>
              <input
                type="text"
                required
                value={fullname}
                onChange={(e) => setFullname(e.target.value)}
                placeholder="Wirawan Mahardika"
                className="input input-bordered w-full"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">Username</legend>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="dika123"
                className="input input-bordered w-full"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">Email</legend>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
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
                placeholder="Min. 8 karakter, huruf besar & angka"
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
                  Mendaftar...
                </>
              ) : (
                "Daftar Sekarang"
              )}
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center text-sm text-base-content/60">
            <p>
              Sudah punya akun?{" "}
              <Link href="/login" className="link link-primary font-semibold">
                Masuk di sini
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
