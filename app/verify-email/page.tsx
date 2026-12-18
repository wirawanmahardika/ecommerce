"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = useState(
    token
      ? "Memverifikasi alamat email Anda..."
      : "Token verifikasi tidak ditemukan pada tautan."
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch("/api/auth/email/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (res.ok) {
          setStatus("success");
          setMessage(json.message ?? "Alamat email berhasil diverifikasi!");
        } else {
          setStatus("error");
          setMessage(
            json.message ?? "Tautan verifikasi tidak valid atau kedaluwarsa."
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        setMessage("Terjadi kesalahan jaringan saat memverifikasi email.");
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="w-full max-w-md space-y-5 rounded-3xl border border-base-300/85 bg-base-100 p-8 text-center shadow-sm">
      {status === "loading" && (
        <span className="loading loading-spinner loading-lg text-primary" />
      )}
      {status === "success" && (
        <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
      )}
      {status === "error" && (
        <XCircle className="mx-auto h-12 w-12 text-error" />
      )}

      <div className="space-y-1.5">
        <h1 className="text-xl font-extrabold">
          {status === "loading"
            ? "Memverifikasi Email"
            : status === "success"
              ? "Email Terverifikasi"
              : "Verifikasi Gagal"}
        </h1>
        <p className="text-sm text-base-content/65">{message}</p>
      </div>

      <div className="pt-2">
        <Link
          href="/profile?tab=account"
          className="btn btn-primary btn-sm rounded-full px-6 font-bold"
        >
          Ke Profil Akun
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-base-200 px-4 py-12">
      <Suspense
        fallback={
          <div className="skeleton h-64 w-full max-w-md rounded-3xl" />
        }
      >
        <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
