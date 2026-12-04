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
    <div className="flex flex-col items-center justify-between gap-3 border-t border-base-300 px-4 py-3 sm:flex-row">
      <p className="text-xs text-base-content/60">
        Menampilkan <span className="font-semibold text-base-content">{start}</span>
        –<span className="font-semibold text-base-content">{end}</span> dari{" "}
        <span className="font-semibold text-base-content">{meta.total}</span> data
      </p>
      <div className="join">
        <button
          type="button"
          onClick={() => onPageChange(meta.page - 1)}
          disabled={!meta.hasPrevPage}
          className="btn btn-sm join-item btn-outline border-base-300"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="btn btn-sm join-item btn-ghost no-animation cursor-default text-xs">
          Hal {meta.page} / {meta.totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(meta.page + 1)}
          disabled={!meta.hasNextPage}
          className="btn btn-sm join-item btn-outline border-base-300"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
