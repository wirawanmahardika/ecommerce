"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2, Wallet } from "lucide-react";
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
  const [customers, setCustomers] = useState<CustomerRow[]>([]);

  const load = useCallback(() => {
    fetch("/api/admin/customers")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data) setCustomers(j.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleEditBalance = async (customer: CustomerRow) => {
    const input = prompt(
      `Masukkan saldo wallet baru untuk ${customer.username}:`,
      String(customer.balance ?? 0)
    );
    if (input === null) return;
    const balance = parseInt(input, 10);
    if (Number.isNaN(balance) || balance < 0) return;

    await fetch(`/api/admin/customers/${customer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ balance }),
    });
    load();
  };

  const handleToggleRole = async (customer: CustomerRow) => {
    const nextRole = customer.role === "admin" ? "user" : "admin";
    await fetch(`/api/admin/customers/${customer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus customer ini?")) return;
    await fetch(`/api/admin/customers/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kelola Customer</h1>
        <p className="mt-1 text-sm text-base-content/60">
          Lihat daftar pengguna, atur role, dan kelola saldo wallet.
        </p>
      </div>

      <div className="card card-border overflow-x-auto bg-base-100 shadow-sm">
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
                      onClick={() => handleEditBalance(c)}
                      className="btn btn-outline btn-xs gap-1 border-base-300"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Ubah Saldo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="btn btn-outline btn-error btn-square btn-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
