"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export default function PaginationBar({
  meta,
  onPageChange,
}: {
  meta: PaginationMeta | null;
  onPageChange: (page: number) => void;
}) {
  if (!meta || meta.total === 0) return null;

  const start = (meta.page - 1) * meta.limit + 1;
  const end = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-base-200 px-5 py-3.5 sm:flex-row">
      <p className="text-xs text-base-content/60 tabular-nums">
        Menampilkan{" "}
        <span className="font-bold text-base-content">{start}</span>&ndash;
        <span className="font-bold text-base-content">{end}</span> dari{" "}
        <span className="font-bold text-base-content">{meta.total}</span> data
      </p>
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(meta.page - 1)}
          disabled={!meta.hasPrevPage}
          aria-label="Halaman sebelumnya"
          className="btn btn-outline btn-xs h-8 w-8 rounded-xl border-base-300 p-0"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="rounded-xl bg-base-200/80 px-3 py-1.5 text-xs font-bold text-base-content tabular-nums">
          Hal. {meta.page} / {meta.totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(meta.page + 1)}
          disabled={!meta.hasNextPage}
          aria-label="Halaman berikutnya"
          className="btn btn-outline btn-xs h-8 w-8 rounded-xl border-base-300 p-0"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
