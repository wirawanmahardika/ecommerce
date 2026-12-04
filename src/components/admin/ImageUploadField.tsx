"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { useToast } from "./ToastProvider";

interface ImageUploadFieldProps {
  folder: "products" | "categories" | "brands" | "avatars";
  value: string;
  onChange: (url: string) => void;
  label?: string;
  compact?: boolean;
}

export default function ImageUploadField({
  folder,
  value,
  onChange,
  label,
  compact = false,
}: ImageUploadFieldProps) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();

      if (!res.ok || !json.data?.url) {
        toast(json.message ?? "Gagal mengunggah gambar ke S3", "error");
        return;
      }

      onChange(json.data.url);
      toast("Gambar berhasil diunggah ke S3", "success");
    } catch {
      toast("Terjadi kesalahan saat mengunggah gambar", "error");
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => handleFileChange(e.target.files?.[0])}
        />
        {value ? (
          <img
            src={value}
            alt="Preview"
            className="h-9 w-9 shrink-0 rounded-box border border-base-300 bg-base-200 object-contain p-0.5"
          />
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-box border border-dashed border-base-300 bg-base-200 text-base-content/40">
            <ImagePlus className="h-4 w-4" />
          </div>
        )}
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="btn btn-outline btn-xs gap-1.5 border-base-300"
        >
          {uploading ? (
            <span className="loading loading-spinner loading-xs" />
          ) : (
            <UploadCloud className="h-3.5 w-3.5" />
          )}
          {value ? "Ganti Gambar" : "Upload S3"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {label && <label className="label text-xs font-semibold">{label}</label>}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files?.[0])}
      />

      <div className="flex items-center gap-3 rounded-box border border-base-300 bg-base-200/40 p-3">
        {value ? (
          <img
            src={value}
            alt="Preview"
            className="h-16 w-16 shrink-0 rounded-box border border-base-300 bg-base-100 object-contain p-1"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-box border border-dashed border-base-300 bg-base-100 text-base-content/40">
            <ImagePlus className="h-6 w-6" />
          </div>
        )}

        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="btn btn-primary btn-xs gap-1.5"
            >
              {uploading ? (
                <span className="loading loading-spinner loading-xs" />
              ) : (
                <UploadCloud className="h-3.5 w-3.5" />
              )}
              {uploading
                ? "Mengunggah..."
                : value
                  ? "Ganti Gambar"
                  : "Pilih & Upload ke S3"}
            </button>

            {value && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => onChange("")}
                className="btn btn-outline btn-error btn-xs gap-1"
              >
                <Trash2 className="h-3 w-3" />
                Hapus
              </button>
            )}
          </div>
          <p className="text-[11px] text-base-content/55">
            JPG, PNG, WebP, atau GIF (maks. 5MB) • Disimpan di S3 Storage
          </p>
        </div>
      </div>
    </div>
  );
}
