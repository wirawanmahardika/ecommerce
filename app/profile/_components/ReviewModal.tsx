"use client";

import { useState } from "react";
import { Star, X } from "lucide-react";
import type { ReviewTarget } from "./OrderCard";

interface ReviewModalProps {
  initialTarget: ReviewTarget;
  onClose: () => void;
  onSubmitted: (message: string) => void;
}

export function ReviewModal({
  initialTarget,
  onClose,
  onSubmitted,
}: ReviewModalProps) {
  const [rating, setRating] = useState(initialTarget.rating);
  const [comment, setComment] = useState(initialTarget.comment);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: initialTarget.orderId,
          productId: initialTarget.productId,
          rating,
          comment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Gagal mengirim ulasan");
        return;
      }
      onSubmitted(json.message ?? "Ulasan berhasil disimpan!");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-md rounded-3xl">
        <div className="flex items-center justify-between border-b border-base-200 pb-3">
          <div>
            <h3 className="text-lg font-extrabold">Beri Ulasan Produk</h3>
            <p className="text-xs text-base-content/60">
              {initialTarget.productName} &bull; Pesanan #
              {initialTarget.orderId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-circle btn-sm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="alert alert-error alert-soft rounded-xl py-2 text-xs font-semibold">
              <span>{error}</span>
            </div>
          )}

          <div className="rounded-2xl bg-base-200/60 p-4 text-center">
            <span className="block text-xs font-bold uppercase tracking-wider text-base-content/55">
              Kepuasan Anda
            </span>
            <div className="mt-2 flex items-center justify-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="btn btn-ghost btn-circle btn-sm"
                  aria-label={`Bintang ${star}`}
                >
                  <Star
                    className={`h-7 w-7 transition ${
                      star <= rating
                        ? "fill-warning text-warning"
                        : "text-base-300"
                    }`}
                  />
                </button>
              ))}
            </div>
            <span className="mt-1 inline-block text-xs font-extrabold text-warning">
              {rating} dari 5 Bintang
            </span>
          </div>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Ceritakan Pengalaman Anda (Opsional)
            </legend>
            <textarea
              rows={3}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Kualitas bahan nyaman, ukuran pas, pengiriman cepat..."
              className="textarea textarea-bordered w-full rounded-2xl text-sm"
            />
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
              disabled={saving}
              className="btn btn-primary btn-sm rounded-full px-5 font-bold"
            >
              {saving ? "Mengirim..." : "Publikasikan Ulasan"}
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
