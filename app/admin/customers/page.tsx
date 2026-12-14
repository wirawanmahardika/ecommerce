"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import PaginationBar, {
  PaginationMeta,
} from "@/src/shared/ui/PaginationBar";
import { useToast } from "@/src/shared/ui/ToastProvider";

interface CustomerRow {
  id: string;
  fullname: string;
  username: string;
  email: string;
}

export default function AdminCustomersPage() {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [pendingDelete, setPendingDelete] = useState<CustomerRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
    });
    if (query) params.set("q", query);

    fetch(`/api/admin/customers?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setCustomers(j.data);
        if (j?.meta) setMeta(j.meta);
      })
      .catch(() => toast("Gagal memuat data customer", "error"))
      .finally(() => setLoading(false));
  }, [page, query, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/customers/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menghapus customer", "error");
        return;
      }
      toast(`Customer @${pendingDelete.username} dihapus`, "success");
      load();
    } finally {
      setSubmitting(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kelola Customer</h1>
        <p className="mt-1 text-sm text-base-content/60">
          Lihat dan kelola daftar akun customer terdaftar.
        </p>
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
            placeholder="Cari nama, username, atau email..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="grow"
          />
        </label>

        <button type="submit" className="btn btn-outline btn-sm border-base-300">
          Cari
        </button>
      </form>

      <div className="card card-border bg-base-100 shadow-sm">
        <div className="overflow-x-auto">
          <table className="table">
            <thead className="bg-base-200">
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th className="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-base-200/50">
                  <td>
                    <p className="font-semibold">{c.fullname}</p>
                    <p className="text-xs text-base-content/60">@{c.username}</p>
                  </td>
                  <td className="text-base-content/70">{c.email}</td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingDelete(c)}
                        className="btn btn-outline btn-error btn-square btn-xs"
                        aria-label={`Hapus ${c.username}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && customers.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="py-10 text-center text-base-content/50"
                  >
                    Tidak ada customer ditemukan.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={3} className="py-10 text-center">
                    <span className="loading loading-spinner loading-md text-primary" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar meta={meta} onPageChange={setPage} />
      </div>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={`Hapus Customer @${pendingDelete?.username}?`}
        description="Customer yang sudah memiliki riwayat pesanan tidak dapat dihapus."
        confirmLabel="Ya, Hapus"
        confirmTone="error"
        loading={submitting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
