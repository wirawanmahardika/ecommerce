"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Search, Trash2, Wallet, X } from "lucide-react";
import ConfirmModal from "@/src/components/admin/ConfirmModal";
import PaginationBar, {
  PaginationMeta,
} from "@/src/components/admin/PaginationBar";
import { useToast } from "@/src/components/admin/ToastProvider";
import { formatCurrency } from "@/src/lib/utils";

interface CustomerRow {
  id: string;
  fullname: string;
  username: string;
  email: string;
  role: "user" | "admin";
  balance: number | null;
}

export default function AdminCustomersPage() {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [walletTarget, setWalletTarget] = useState<CustomerRow | null>(null);
  const [newBalance, setNewBalance] = useState("");
  const [pendingDelete, setPendingDelete] = useState<CustomerRow | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "15",
    });
    if (query) params.set("q", query);
    if (roleFilter) params.set("role", roleFilter);

    fetch(`/api/admin/customers?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setCustomers(j.data);
        if (j?.meta) setMeta(j.meta);
      })
      .catch(() => toast("Gagal memuat data customer", "error"))
      .finally(() => setLoading(false));
  }, [page, query, roleFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openWalletModal = (customer: CustomerRow) => {
    setWalletTarget(customer);
    setNewBalance(String(customer.balance ?? 0));
  };

  const handleSaveBalance = async (e: FormEvent) => {
    e.preventDefault();
    if (!walletTarget) return;
    const balance = parseInt(newBalance, 10);
    if (Number.isNaN(balance) || balance < 0) {
      toast("Saldo harus berupa angka non-negatif", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/customers/${walletTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ balance }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal memperbarui saldo", "error");
        return;
      }
      toast(
        `Saldo @${walletTarget.username} diperbarui & dicatat ke ledger`,
        "success"
      );
      setWalletTarget(null);
      load();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleRole = async (customer: CustomerRow) => {
    const nextRole = customer.role === "admin" ? "user" : "admin";
    const res = await fetch(`/api/admin/customers/${customer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      toast(`Role @${customer.username} diubah ke ${nextRole}`, "success");
      load();
    } else {
      toast("Gagal mengubah role", "error");
    }
  };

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
          Lihat daftar pengguna, atur role, dan kelola saldo wallet secara teraudit.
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

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="select select-bordered select-sm bg-base-100 sm:w-40"
        >
          <option value="">Semua Role</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>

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
                <th>Role</th>
                <th>Saldo Wallet</th>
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
                  <td>
                    <button
                      type="button"
                      onClick={() => handleToggleRole(c)}
                      className={`badge badge-sm cursor-pointer font-semibold capitalize ${
                        c.role === "admin" ? "badge-neutral" : "badge-ghost"
                      }`}
                      title="Klik untuk ubah role"
                    >
                      {c.role}
                    </button>
                  </td>
                  <td className="font-semibold text-primary">
                    {formatCurrency(c.balance ?? 0)}
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openWalletModal(c)}
                        className="btn btn-outline btn-xs gap-1 border-base-300"
                      >
                        <Wallet className="h-3.5 w-3.5" />
                        Ubah Saldo
                      </button>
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
                    colSpan={5}
                    className="py-10 text-center text-base-content/50"
                  >
                    Tidak ada customer ditemukan.
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td colSpan={5} className="py-10 text-center">
                    <span className="loading loading-spinner loading-md text-primary" />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar meta={meta} onPageChange={setPage} />
      </div>

      {walletTarget && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="flex items-center justify-between border-b border-base-200 pb-3">
              <h3 className="text-base font-bold">
                Penyesuaian Saldo Wallet (@{walletTarget.username})
              </h3>
              <button
                type="button"
                onClick={() => setWalletTarget(null)}
                className="btn btn-ghost btn-square btn-sm"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBalance} className="mt-4 space-y-4">
              <div className="rounded-box bg-base-200/70 p-3 text-sm">
                <span className="text-base-content/60">Saldo Saat Ini:</span>{" "}
                <span className="font-bold text-primary">
                  {formatCurrency(walletTarget.balance ?? 0)}
                </span>
              </div>
              <div>
                <label className="label text-xs font-semibold">
                  Saldo Baru (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={newBalance}
                  onChange={(e) => setNewBalance(e.target.value)}
                  className="input input-bordered input-sm w-full"
                />
                <p className="mt-1 text-xs text-base-content/60">
                  Perubahan akan otomatis dicatat sebagai mutasi{" "}
                  <code>adjustment</code> di ledger wallet.
                </p>
              </div>
              <div className="modal-action">
                <button
                  type="button"
                  onClick={() => setWalletTarget(null)}
                  className="btn btn-ghost btn-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary btn-sm"
                >
                  {submitting && (
                    <span className="loading loading-spinner loading-xs" />
                  )}
                  Simpan Saldo
                </button>
              </div>
            </form>
          </div>
          <div
            className="modal-backdrop bg-black/40"
            onClick={() => setWalletTarget(null)}
          />
        </div>
      )}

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
