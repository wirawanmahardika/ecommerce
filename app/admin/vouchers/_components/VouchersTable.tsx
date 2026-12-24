"use client";

import { Pencil, TicketPercent, Trash2 } from "lucide-react";
import PaginationBar, {
  type PaginationMeta,
} from "@/src/shared/ui/PaginationBar";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import type { VoucherRow } from "./admin-vouchers.contract";

interface VouchersTableProps {
  vouchers: VoucherRow[];
  meta: PaginationMeta | null;
  loading: boolean;
  onPageChange: (page: number) => void;
  onToggleActive: (voucher: VoucherRow) => void;
  onEdit: (voucher: VoucherRow) => void;
  onDelete: (voucher: VoucherRow) => void;
}

export default function VouchersTable({
  vouchers,
  meta,
  loading,
  onPageChange,
  onToggleActive,
  onEdit,
  onDelete,
}: VouchersTableProps) {
  return (
    <div className="card card-border bg-base-100 shadow-sm">
      <div className="overflow-x-auto">
        <table className="table">
          <thead className="bg-base-200">
            <tr>
              <th>Kode</th>
              <th>Diskon</th>
              <th>Min. Belanja</th>
              <th>Kuota</th>
              <th>Masa Berlaku</th>
              <th>Status</th>
              <th className="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {vouchers.map((v) => (
              <tr key={v.id} className="hover:bg-base-200/50">
                <td>
                  <div className="flex items-center gap-2">
                    <TicketPercent className="h-4 w-4 text-primary" />
                    <div>
                      <p className="font-mono text-sm font-bold">{v.code}</p>
                      {v.description && (
                        <p className="max-w-xs truncate text-xs text-base-content/60">
                          {v.description}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  <span className="font-semibold text-primary">
                    {v.discountType === "percentage"
                      ? `${v.discountValue}%`
                      : formatCurrency(v.discountValue)}
                  </span>
                  {v.discountType === "percentage" &&
                    v.maxDiscountAmount != null && (
                      <p className="text-xs text-base-content/60">
                        Maks. {formatCurrency(v.maxDiscountAmount)}
                      </p>
                    )}
                </td>
                <td className="text-sm">
                  {v.minOrderAmount > 0
                    ? formatCurrency(v.minOrderAmount)
                    : "Tanpa minimal"}
                </td>
                <td className="font-mono text-xs">
                  <p>
                    {v.usedCount} / {v.usageLimit ?? "∞"}
                  </p>
                  <p className="text-[11px] text-base-content/55">
                    Maks/akun: {v.perUserLimit ?? "∞"}
                  </p>
                </td>
                <td className="text-xs text-base-content/60">
                  {v.expiresAt ? (
                    <span>s/d {formatDate(v.expiresAt)}</span>
                  ) : (
                    <span>Selamanya</span>
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => onToggleActive(v)}
                    className={`badge badge-sm cursor-pointer font-semibold ${
                      v.isActive
                        ? "badge-soft badge-success"
                        : "badge-ghost"
                    }`}
                  >
                    {v.isActive ? "Aktif" : "Nonaktif"}
                  </button>
                </td>
                <td className="text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEdit(v)}
                      className="btn btn-outline btn-xs btn-square border-base-300"
                      aria-label={`Edit ${v.code}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(v)}
                      className="btn btn-outline btn-error btn-xs btn-square"
                      aria-label={`Hapus ${v.code}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {!loading && vouchers.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="py-10 text-center text-base-content/50"
                >
                  Belum ada voucher. Klik &quot;Tambah Voucher&quot; untuk
                  membuat promo pertama.
                </td>
              </tr>
            )}
            {loading && (
              <tr>
                <td colSpan={7} className="py-10 text-center">
                  <span className="loading loading-spinner loading-md text-primary" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <PaginationBar meta={meta} onPageChange={onPageChange} />
    </div>
  );
}
