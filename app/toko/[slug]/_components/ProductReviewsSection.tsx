"use client";

import { useMemo } from "react";
import { BadgeCheck, MessageSquare, Star } from "lucide-react";
import { formatDate } from "@/src/shared/lib/utils";
import type { ProductReviewItem } from "./product-detail.contract";

interface ProductReviewsSectionProps {
  rating: string | null;
  reviews: ProductReviewItem[];
  reviewTotal: number;
}

export default function ProductReviewsSection({
  rating,
  reviews,
  reviewTotal,
}: ProductReviewsSectionProps) {
  const ratingDistribution = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const rev of reviews) {
      const r = Math.min(5, Math.max(1, Math.round(rev.rating)));
      counts[r] = (counts[r] ?? 0) + 1;
    }
    return [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: counts[star] ?? 0,
      pct:
        reviews.length > 0
          ? Math.round(((counts[star] ?? 0) / reviews.length) * 100)
          : 0,
    }));
  }, [reviews]);

  return (
    <section
      id="ulasan"
      className="scroll-mt-24 rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold sm:text-xl">
              Ulasan Pembeli Terverifikasi
            </h2>
            <p className="text-xs text-base-content/60">
              Seluruh ulasan berasal dari pelanggan dengan pesanan selesai
            </p>
          </div>
        </div>
        <span className="badge badge-soft badge-success gap-1.5 py-3 font-semibold">
          <BadgeCheck className="h-3.5 w-3.5" />
          100% Transaksi Asli
        </span>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Score Summary & Distribution */}
        <div className="rounded-2xl bg-base-200/65 p-6 lg:col-span-4">
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-extrabold tracking-tight text-base-content tabular-nums">
              {rating ?? "5.0"}
            </span>
            <span className="text-sm font-semibold text-base-content/50">
              / 5.0
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className="h-4.5 w-4.5 fill-warning text-warning"
              />
            ))}
          </div>
          <p className="mt-1 text-xs font-medium text-base-content/60">
            Berdasarkan {reviewTotal} ulasan terverifikasi
          </p>

          <div className="mt-5 space-y-2">
            {ratingDistribution.map((row) => (
              <div
                key={row.star}
                className="flex items-center gap-2.5 text-xs"
              >
                <span className="flex w-8 shrink-0 items-center gap-1 font-bold tabular-nums">
                  {row.star}
                  <Star className="h-3 w-3 fill-warning text-warning" />
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-base-300">
                  <div
                    className="h-full rounded-full bg-warning transition-all"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-7 text-right font-medium text-base-content/55 tabular-nums">
                  {row.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Review List */}
        <div className="lg:col-span-8">
          {reviews.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-base-300 px-6 py-12 text-center">
              <Star className="mb-2 h-8 w-8 text-base-content/25" />
              <p className="text-sm font-bold">Belum ada ulasan tertulis</p>
              <p className="mt-1 max-w-sm text-xs text-base-content/60">
                Beli produk ini dan bagikan pengalaman Anda melalui halaman
                Pesanan Saya setelah pesanan selesai!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-base-200">
              {reviews.map((rev) => {
                const initials = rev.reviewerName
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase();
                return (
                  <article
                    key={rev.id}
                    className="space-y-2.5 py-5 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/12 text-xs font-bold text-primary">
                          {initials}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold">
                              {rev.reviewerName}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">
                              <BadgeCheck className="h-3 w-3" />
                              Terverifikasi
                            </span>
                          </div>
                          <span className="text-[11px] text-base-content/50">
                            {formatDate(rev.createdAt)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-4 w-4 ${
                              star <= rev.rating
                                ? "fill-warning text-warning"
                                : "text-base-300"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {rev.comment && (
                      <p className="pl-12 text-sm leading-relaxed text-base-content/80">
                        {rev.comment}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
