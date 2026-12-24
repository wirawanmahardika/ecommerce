"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import type { PaginationMeta } from "@/src/shared/ui/PaginationBar";
import { useToast } from "@/src/shared/ui/ToastProvider";
import type { Option, ProductRow } from "./_components/admin-products.contract";
import ProductsTable from "./_components/ProductsTable";
import ProductFormModal from "./_components/ProductFormModal";

export default function AdminProductsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [brands, setBrands] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterBrand, setFilterBrand] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ProductRow | null>(null);

  const loadProducts = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
      includeInactive: "true",
      status: filterStatus,
    });
    if (query) params.set("q", query);
    if (filterCategory) params.set("categoryIds", filterCategory);
    if (filterBrand) params.set("brandIds", filterBrand);

    fetch(`/api/products?${params.toString()}`)
      .then((r) => r.json())
      .then((j) => {
        setProducts(j.data ?? []);
        if (j.meta) setMeta(j.meta);
      })
      .catch(() => toast("Gagal memuat daftar produk", "error"))
      .finally(() => setLoading(false));
  }, [page, query, filterCategory, filterBrand, filterStatus, toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const loadOptions = useCallback(() => {
    fetch("/api/brands")
      .then((r) => r.json())
      .then((j) => setBrands(j.data ?? []))
      .catch(() => {});
    fetch("/api/categories")
      .then((r) => r.json())
      .then((j) => setCategories(j.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (p: ProductRow) => {
    setEditing(p);
    setModalOpen(true);
  };

  const handleToggleActive = async (p: ProductRow) => {
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !p.isActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.message ?? "Gagal mengubah status produk", "error");
      return;
    }
    toast(
      `Produk "${p.name}" ${!p.isActive ? "diaktifkan kembali" : "diarsipkan dari etalase"}`,
      "success"
    );
    loadProducts();
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(
          res.status === 409
            ? "Produk pernah dipesan sehingga tidak dapat dihapus. Gunakan toggle Status untuk mengarsipkan dari etalase."
            : json.message ?? "Gagal menghapus produk",
          "error"
        );
        return;
      }
      toast(`Produk "${pendingDelete.name}" dihapus`, "success");
      loadProducts();
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">Kelola Produk</h1>
          <p className="mt-1 text-sm text-base-content/60">
            Kelola katalog, harga, stok, galeri gambar, dan varian SKU produk.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn btn-primary btn-sm gap-2"
        >
          <Plus className="h-4 w-4" />
          Tambah Produk
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(searchInput.trim());
          setPage(1);
        }}
        className="flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <label className="input input-bordered input-sm flex flex-1 items-center gap-2 bg-base-100">
          <Search className="h-4 w-4 text-base-content/50" />
          <input
            type="text"
            placeholder="Cari nama produk..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="grow"
          />
        </label>

        <select
          value={filterCategory}
          onChange={(e) => {
            setFilterCategory(e.target.value);
            setPage(1);
          }}
          className="select select-bordered select-sm bg-base-100 sm:w-44"
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={filterBrand}
          onChange={(e) => {
            setFilterBrand(e.target.value);
            setPage(1);
          }}
          className="select select-bordered select-sm bg-base-100 sm:w-44"
        >
          <option value="">Semua Brand</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => {
            setFilterStatus(e.target.value);
            setPage(1);
          }}
          className="select select-bordered select-sm bg-base-100 sm:w-40"
        >
          <option value="all">Semua Status</option>
          <option value="active">Aktif</option>
          <option value="inactive">Diarsipkan</option>
        </select>

        <button type="submit" className="btn btn-outline btn-sm border-base-300">
          Filter
        </button>
      </form>

      <ProductsTable
        products={products}
        meta={meta}
        loading={loading}
        onPageChange={setPage}
        onToggleActive={handleToggleActive}
        onEdit={openEdit}
        onDelete={setPendingDelete}
      />

      {modalOpen && (
        <ProductFormModal
          key={editing?.id ?? "new"}
          editing={editing}
          brands={brands}
          categories={categories}
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            loadProducts();
            loadOptions();
          }}
        />
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={`Hapus "${pendingDelete?.name}"?`}
        description="Produk yang sudah pernah dipesan tidak dapat dihapus karena dilindungi oleh integritas riwayat pesanan."
        confirmLabel="Ya, Hapus"
        confirmTone="error"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
