"use client";

import { Package, Pencil, Star, Trash2 } from "lucide-react";
import PaginationBar, {
  type PaginationMeta,
} from "@/src/shared/ui/PaginationBar";
import { formatCurrency } from "@/src/shared/lib/utils";
import type { ProductRow } from "./admin-products.contract";

interface ProductsTableProps {
  products: ProductRow[];
  meta: PaginationMeta | null;
  loading: boolean;
  onPageChange: (page: number) => void;
  onToggleActive: (product: ProductRow) => void;
  onEdit: (product: ProductRow) => void;
  onDelete: (product: ProductRow) => void;
}

export default function ProductsTable({
  products,
  meta,
  loading,
  onPageChange,
  onToggleActive,
  onEdit,
  onDelete,
}: ProductsTableProps) {
  return (
    <div className="card card-border bg-base-100 shadow-sm">
      <div className="overflow-x-auto">
        <table className="table">
          <thead className="bg-base-200">
            <tr>
              <th>Produk</th>
              <th>Kategori / Brand</th>
              <th>Harga</th>
              <th>Stok</th>
              <th>Status</th>
              <th>Featured</th>
              <th className="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-base-200/50">
                <td>
                  <div className="flex items-center gap-3">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="h-10 w-10 rounded-box bg-base-200 object-contain p-1"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-box bg-base-200 text-base-content/30">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <span className="font-semibold">{p.name}</span>
                  </div>
                </td>
                <td className="text-xs text-base-content/70">
                  <span className="badge badge-ghost badge-xs mr-1 capitalize">
                    {p.categoryName ?? "-"}
                  </span>
                  <span className="capitalize">{p.brandName ?? "-"}</span>
                </td>
                <td className="font-semibold">{formatCurrency(p.price)}</td>
                <td>
                  <span
                    className={`badge badge-sm font-semibold ${
                      p.stock === 0
                        ? "badge-error"
                        : p.stock <= 5
                          ? "badge-warning badge-soft"
                          : "badge-success badge-soft"
                    }`}
                  >
                    {p.stock === 0 ? "Habis" : p.stock}
                  </span>
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => onToggleActive(p)}
                    title="Klik untuk mengubah status publikasi"
                    className={`badge badge-sm cursor-pointer font-semibold ${
                      p.isActive
                        ? "badge-soft badge-success"
                        : "badge-ghost"
                    }`}
                  >
                    {p.isActive ? "Aktif" : "Arsip"}
                  </button>
                </td>
                <td>
                  {p.isFeatured ? (
                    <span className="badge badge-primary badge-soft badge-xs gap-1">
                      <Star className="h-3 w-3 fill-current" />
                      Featured
                    </span>
                  ) : (
                    <span className="text-xs text-base-content/40">-</span>
                  )}
                </td>
                <td className="text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEdit(p)}
                      className="btn btn-outline btn-square btn-xs border-base-300"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(p)}
                      className="btn btn-outline btn-error btn-square btn-xs"
                      aria-label={`Hapus ${p.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {!loading && products.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="py-10 text-center text-base-content/50"
                >
                  Belum ada produk sesuai filter.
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
