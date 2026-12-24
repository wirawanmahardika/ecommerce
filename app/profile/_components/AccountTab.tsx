"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Mail, MessageCircle, Pencil } from "lucide-react";
import { ChangePasswordSection } from "./ChangePasswordSection";
import type { UserProfile } from "./profile.contract";

interface AccountTabProps {
  user: UserProfile;
  promptCompleteWhatsapp: boolean;
  onOpenEditProfile: () => void;
  onRefresh: () => void;
  onMessage: (message: string | null) => void;
}

export function AccountTab({
  user,
  promptCompleteWhatsapp,
  onOpenEditProfile,
  onRefresh,
  onMessage,
}: AccountTabProps) {
  const [sendingVerification, setSendingVerification] = useState(false);
  const [devVerifyUrl, setDevVerifyUrl] = useState<string | null>(null);

  const [waSendingOtp, setWaSendingOtp] = useState(false);
  const [waVerifyingOtp, setWaVerifyingOtp] = useState(false);
  const [waOtpSentPhone, setWaOtpSentPhone] = useState<string | null>(null);
  const [waOtpCode, setWaOtpCode] = useState("");
  const [waCooldownSec, setWaCooldownSec] = useState(0);
  const [waMsg, setWaMsg] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (waCooldownSec <= 0) return;
    const timer = setInterval(() => {
      setWaCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [waCooldownSec]);

  const handleRequestEmailVerification = async () => {
    setSendingVerification(true);
    setDevVerifyUrl(null);
    onMessage(null);
    try {
      const res = await fetch("/api/auth/email/send-verification", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        onMessage(json.message ?? "Gagal mengirim tautan verifikasi email");
        return;
      }
      onMessage(json.message ?? "Tautan verifikasi email berhasil dibuat");
      if (json.data?.devActionUrl) {
        setDevVerifyUrl(json.data.devActionUrl);
      }
    } finally {
      setSendingVerification(false);
    }
  };

  const handleSendWhatsAppOtp = async () => {
    const targetPhone = user.whatsappNumber?.trim();
    if (!targetPhone) {
      onOpenEditProfile();
      return;
    }
    setWaSendingOtp(true);
    setWaMsg(null);
    try {
      const res = await fetch("/api/auth/whatsapp/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: targetPhone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWaMsg({
          tone: "error",
          text: json.message ?? "Gagal mengirim kode OTP WhatsApp",
        });
        return;
      }
      const normalized = json.data?.phoneNumber ?? targetPhone;
      setWaOtpSentPhone(normalized);
      setWaOtpCode("");
      setWaCooldownSec(60);
      setWaMsg({
        tone: "success",
        text:
          json.message ?? "Kode OTP 6 digit berhasil dikirim ke WhatsApp Anda.",
      });
    } catch {
      setWaMsg({
        tone: "error",
        text: "Terjadi kesalahan jaringan saat mengirim OTP WhatsApp",
      });
    } finally {
      setWaSendingOtp(false);
    }
  };

  const handleVerifyWhatsAppOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPhone = waOtpSentPhone || user.whatsappNumber?.trim();
    if (!targetPhone || !waOtpCode.trim()) return;
    setWaVerifyingOtp(true);
    setWaMsg(null);
    try {
      const res = await fetch("/api/auth/whatsapp/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: targetPhone,
          code: waOtpCode.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWaMsg({
          tone: "error",
          text: json.message ?? "Gagal memverifikasi kode OTP",
        });
        return;
      }
      setWaMsg({
        tone: "success",
        text: "Nomor WhatsApp Anda berhasil diverifikasi!",
      });
      setWaOtpSentPhone(null);
      setWaOtpCode("");
      onRefresh();
    } catch {
      setWaMsg({
        tone: "error",
        text: "Terjadi kesalahan jaringan saat memverifikasi OTP",
      });
    } finally {
      setWaVerifyingOtp(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-4">
          <div>
            <h2 className="text-lg font-extrabold">Informasi Akun</h2>
            <p className="text-xs text-base-content/60">
              Identitas profil yang digunakan untuk pemesanan dan ulasan produk
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenEditProfile}
            className="btn btn-primary btn-sm rounded-full px-4 font-bold"
          >
            <Pencil className="h-3.5 w-3.5" />
            Ubah Data Profil
          </button>
        </div>

        {(!user.whatsappNumber || promptCompleteWhatsapp) &&
          !user.whatsappNumber && (
            <div
              role="alert"
              className="alert alert-warning alert-soft mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl text-xs font-semibold"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  Nomor WhatsApp Anda belum diisi. Lengkapi nomor WhatsApp untuk
                  keamanan akun dan verifikasi OTP.
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenEditProfile}
                className="btn btn-warning btn-xs rounded-full font-bold"
              >
                Tambah WhatsApp
              </button>
            </div>
          )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-base-200/60 p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
              Nama Lengkap
            </span>
            <p className="mt-1 text-sm font-extrabold">{user.fullname}</p>
          </div>
          <div className="rounded-2xl bg-base-200/60 p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
              Username
            </span>
            <p className="mt-1 text-sm font-extrabold">@{user.username}</p>
          </div>
          <div className="rounded-2xl bg-base-200/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                Alamat Email
              </span>
              <span
                className={`badge badge-xs font-bold ${
                  user.emailValidated
                    ? "badge-soft badge-success"
                    : "badge-soft badge-warning"
                }`}
              >
                {user.emailValidated ? "Terverifikasi" : "Belum Verifikasi"}
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 truncate text-sm font-extrabold">
              <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{user.email}</span>
            </p>
            {!user.emailValidated && (
              <div className="mt-2.5 space-y-1.5">
                <button
                  type="button"
                  disabled={sendingVerification}
                  onClick={handleRequestEmailVerification}
                  className="btn btn-outline btn-primary btn-xs rounded-full font-bold"
                >
                  {sendingVerification ? "Mengirim..." : "Verifikasi Email"}
                </button>
                {devVerifyUrl && (
                  <p className="text-[11px]">
                    <Link
                      href={devVerifyUrl}
                      className="link link-primary font-bold"
                    >
                      Buka tautan verifikasi (Dev) &rarr;
                    </Link>
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="rounded-2xl bg-base-200/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                Nomor WhatsApp
              </span>
              <span
                className={`badge badge-xs font-bold ${
                  user.whatsappVerified
                    ? "badge-soft badge-success"
                    : "badge-soft badge-warning"
                }`}
              >
                {user.whatsappVerified ? "Terverifikasi" : "Belum Verifikasi"}
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 truncate text-sm font-extrabold">
              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-success" />
              <span className="truncate">
                {user.whatsappNumber ? `+${user.whatsappNumber}` : "Belum diisi"}
              </span>
            </p>
            {!user.whatsappVerified && (
              <div className="mt-2.5">
                {user.whatsappNumber ? (
                  <button
                    type="button"
                    disabled={waSendingOtp || waCooldownSec > 0}
                    onClick={handleSendWhatsAppOtp}
                    className="btn btn-outline btn-success btn-xs rounded-full font-bold"
                  >
                    {waSendingOtp
                      ? "Mengirim OTP..."
                      : waCooldownSec > 0
                        ? `Kirim Ulang (${waCooldownSec}d)`
                        : waOtpSentPhone
                          ? "Kirim Ulang OTP"
                          : "Verifikasi WhatsApp"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenEditProfile}
                    className="btn btn-outline btn-warning btn-xs rounded-full font-bold"
                  >
                    Tambah WhatsApp
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {(waMsg || waOtpSentPhone) && (
          <div className="mt-4 space-y-3">
            {waMsg && (
              <div
                className={`alert alert-soft rounded-2xl text-xs font-semibold ${
                  waMsg.tone === "success" ? "alert-success" : "alert-error"
                }`}
              >
                <span>{waMsg.text}</span>
              </div>
            )}

            {waOtpSentPhone && !user.whatsappVerified && (
              <form
                onSubmit={handleVerifyWhatsAppOtp}
                className="rounded-2xl border border-success/30 bg-success/5 p-4"
              >
                <p className="mb-3 text-xs font-semibold text-base-content/80">
                  Masukkan 6 digit kode OTP yang dikirim ke WhatsApp{" "}
                  <span className="font-mono font-bold">+{waOtpSentPhone}</span>
                  :
                </p>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={waOtpCode}
                    onChange={(e) =>
                      setWaOtpCode(
                        e.target.value.replace(/\D/g, "").slice(0, 6)
                      )
                    }
                    placeholder="6 digit kode OTP"
                    className="input input-bordered input-sm w-full max-w-xs rounded-xl font-mono text-base tracking-[0.3em]"
                  />
                  <button
                    type="submit"
                    disabled={waVerifyingOtp || waOtpCode.length !== 6}
                    className="btn btn-success btn-sm rounded-full px-5 font-bold"
                  >
                    {waVerifyingOtp ? "Memverifikasi..." : "Verifikasi OTP"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>

      <ChangePasswordSection />
    </div>
  );
}
