"use client";

import { useState } from "react";
import { Upload, User, X } from "lucide-react";
import type { UserProfile } from "./profile.contract";

interface EditProfileModalProps {
  user: UserProfile;
  onClose: () => void;
  onSaved: (updated: UserProfile) => void;
}

export function EditProfileModal({
  user,
  onClose,
  onSaved,
}: EditProfileModalProps) {
  const [profileForm, setProfileForm] = useState({
    fullname: user.fullname,
    username: user.username,
    email: user.email,
    whatsappNumber: user.whatsappNumber ?? "",
    avatarUrl: user.avatarUrl ?? (null as string | null),
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const handleUploadAvatar = async (file: File) => {
    setUploadingAvatar(true);
    setProfileError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "avatars");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileError(json.message ?? "Gagal mengunggah foto profil");
        return;
      }
      setProfileForm((prev) => ({ ...prev, avatarUrl: json.data.url }));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullname: profileForm.fullname,
          username: profileForm.username,
          email: profileForm.email,
          whatsappNumber: profileForm.whatsappNumber,
          avatarUrl: profileForm.avatarUrl || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setProfileError(json.message ?? "Gagal memperbarui profil");
        return;
      }
      onSaved(json.data);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-md rounded-3xl">
        <div className="flex items-center justify-between border-b border-base-200 pb-3">
          <h3 className="text-lg font-extrabold">Edit Profil</h3>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-circle btn-sm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
          {profileError && (
            <div
              role="alert"
              className="alert alert-error alert-soft rounded-2xl py-2 text-xs font-semibold"
            >
              <span>{profileError}</span>
            </div>
          )}

          <div className="flex items-center gap-4 pb-1">
            {profileForm.avatarUrl ? (
              <img
                src={profileForm.avatarUrl}
                alt={profileForm.fullname || "Avatar"}
                className="h-16 w-16 rounded-2xl border border-base-300 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <User className="h-7 w-7" />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="btn btn-outline btn-xs h-8 cursor-pointer gap-1.5 rounded-full px-3">
                <Upload className="h-3.5 w-3.5" />
                {uploadingAvatar ? "Mengunggah..." : "Ubah Foto"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingAvatar}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadAvatar(file);
                    e.target.value = "";
                  }}
                />
              </label>
              {profileForm.avatarUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setProfileForm((prev) => ({
                      ...prev,
                      avatarUrl: null,
                    }))
                  }
                  className="btn btn-ghost btn-xs rounded-full text-error"
                >
                  Hapus Foto
                </button>
              )}
            </div>
          </div>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Nama Lengkap
            </legend>
            <input
              type="text"
              required
              value={profileForm.fullname}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  fullname: e.target.value,
                })
              }
              className="input input-bordered w-full rounded-xl"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Username
            </legend>
            <input
              type="text"
              required
              value={profileForm.username}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  username: e.target.value,
                })
              }
              className="input input-bordered w-full rounded-xl"
            />
            <p className="label text-xs text-base-content/50">
              Minimal 4 karakter (huruf, angka, atau underscore).
            </p>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">Email</legend>
            <input
              type="email"
              required
              value={profileForm.email}
              onChange={(e) =>
                setProfileForm({ ...profileForm, email: e.target.value })
              }
              className="input input-bordered w-full rounded-xl"
            />
            <p className="label text-xs text-base-content/50">
              Mengubah email akan memerlukan verifikasi ulang.
            </p>
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Nomor WhatsApp
            </legend>
            <input
              type="tel"
              required
              value={profileForm.whatsappNumber}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  whatsappNumber: e.target.value,
                })
              }
              placeholder="081234567890 atau 6281234567890"
              className="input input-bordered w-full rounded-xl"
            />
            <p className="label text-xs text-base-content/50">
              Mengubah nomor WhatsApp akan memerlukan verifikasi OTP ulang.
            </p>
          </fieldset>

          <div className="modal-action">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm rounded-full"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingProfile || uploadingAvatar}
              className="btn btn-primary btn-sm rounded-full px-5 font-bold"
            >
              {savingProfile ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </div>
      <div
        className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
        onClick={onClose}
      />
    </div>
  );
}
