"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";

export function ChangePasswordSection() {
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMsg({
        tone: "error",
        text: "Konfirmasi password baru tidak cocok",
      });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/password/change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPasswordMsg({
          tone: "error",
          text: json.message ?? "Gagal mengubah password",
        });
        return;
      }
      setPasswordMsg({
        tone: "success",
        text: "Password berhasil diperbarui!",
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8">
      <div className="mb-5 flex items-center gap-2.5 border-b border-base-200 pb-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRound className="h-4.5 w-4.5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold">Ubah Password</h2>
          <p className="text-xs text-base-content/60">
            Gunakan password kuat minimal 8 karakter dengan huruf besar dan
            angka
          </p>
        </div>
      </div>

      {passwordMsg && (
        <div
          className={`alert alert-soft mb-4 rounded-2xl text-xs font-semibold ${
            passwordMsg.tone === "success" ? "alert-success" : "alert-error"
          }`}
        >
          <span>{passwordMsg.text}</span>
        </div>
      )}

      <form
        onSubmit={handleChangePassword}
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <fieldset className="fieldset">
          <legend className="fieldset-legend text-xs font-bold">
            Password Saat Ini
          </legend>
          <input
            type="password"
            required
            value={passwordForm.currentPassword}
            onChange={(e) =>
              setPasswordForm({
                ...passwordForm,
                currentPassword: e.target.value,
              })
            }
            placeholder="••••••••"
            className="input input-bordered input-sm w-full rounded-xl"
          />
        </fieldset>
        <fieldset className="fieldset">
          <legend className="fieldset-legend text-xs font-bold">
            Password Baru
          </legend>
          <input
            type="password"
            required
            minLength={8}
            value={passwordForm.newPassword}
            onChange={(e) =>
              setPasswordForm({
                ...passwordForm,
                newPassword: e.target.value,
              })
            }
            placeholder="Min 8 karakter, A-Z & 0-9"
            className="input input-bordered input-sm w-full rounded-xl"
          />
        </fieldset>
        <fieldset className="fieldset">
          <legend className="fieldset-legend text-xs font-bold">
            Konfirmasi Password Baru
          </legend>
          <input
            type="password"
            required
            minLength={8}
            value={passwordForm.confirmPassword}
            onChange={(e) =>
              setPasswordForm({
                ...passwordForm,
                confirmPassword: e.target.value,
              })
            }
            placeholder="Ketik ulang password baru"
            className="input input-bordered input-sm w-full rounded-xl"
          />
        </fieldset>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={savingPassword}
            className="btn btn-primary btn-sm rounded-full px-5 font-bold"
          >
            {savingPassword ? "Menyimpan..." : "Simpan Password Baru"}
          </button>
        </div>
      </form>
    </section>
  );
}
