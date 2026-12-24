"use client";

import { useState } from "react";
import { ExternalLink, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { formatAddressDisplay } from "@/src/modules/addresses/client";
import { AddressFormModal } from "./AddressFormModal";
import type { SavedAddress, UserProfile } from "./profile.contract";

interface AddressesTabProps {
  user: UserProfile;
  addresses: SavedAddress[];
  onRefresh: () => void;
  onMessage: (message: string | null) => void;
}

export function AddressesTab({
  user,
  addresses,
  onRefresh,
  onMessage,
}: AddressesTabProps) {
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(
    null
  );

  const openNewAddressModal = () => {
    setEditingAddress(null);
    setAddressModalOpen(true);
  };

  const openEditAddressModal = (addr: SavedAddress) => {
    setEditingAddress(addr);
    setAddressModalOpen(true);
  };

  const handleSetDefaultAddress = async (addressId: number) => {
    const res = await fetch(`/api/addresses/${addressId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isDefault: true }),
    });
    if (res.ok) {
      onMessage("Alamat utama diperbarui");
      onRefresh();
    }
  };

  const handleDeleteAddress = async (addressId: number) => {
    const res = await fetch(`/api/addresses/${addressId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      onMessage("Alamat berhasil dihapus");
      onRefresh();
    }
  };

  return (
    <>
      <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-4">
          <div>
            <h2 className="text-lg font-extrabold">Buku Alamat Pengiriman</h2>
            <p className="text-xs text-base-content/60">
              Kelola alamat rumah, kantor, atau tujuan pengiriman checkout Anda
            </p>
          </div>
          <button
            type="button"
            onClick={openNewAddressModal}
            className="btn btn-primary btn-sm rounded-full px-4 font-bold"
          >
            <Plus className="h-4 w-4" />
            Tambah Alamat Baru
          </button>
        </div>

        {addresses.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-base-300 py-16 text-center">
            <MapPin className="mb-2 h-9 w-9 text-base-content/25" />
            <p className="text-sm font-bold">Belum ada alamat tersimpan</p>
            <p className="mt-1 max-w-sm text-xs text-base-content/60">
              Simpan alamat utama Anda agar tidak perlu mengetik ulang saat
              checkout.
            </p>
            <button
              type="button"
              onClick={openNewAddressModal}
              className="btn btn-primary btn-sm mt-4 rounded-full px-5"
            >
              + Tambah Alamat Pertama
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  addr.isDefault
                    ? "border-primary/50 bg-primary/5 shadow-2xs"
                    : "border-base-300 bg-base-100 hover:border-primary/35"
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold">
                        {addr.label}
                      </span>
                      {addr.isDefault && (
                        <span className="badge badge-soft badge-primary badge-xs font-bold">
                          Alamat Utama
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr.id)}
                          className="btn btn-ghost btn-xs rounded-lg"
                          title="Jadikan alamat utama"
                        >
                          <Star className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditAddressModal(addr)}
                        className="btn btn-ghost btn-xs rounded-lg text-primary"
                        title="Edit alamat"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="btn btn-ghost btn-xs rounded-lg text-error"
                        title="Hapus alamat"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm font-bold text-base-content/90">
                    {addr.recipientName} &bull; {addr.phone}
                  </p>
                  <p className="text-xs leading-relaxed text-base-content/70">
                    {formatAddressDisplay(addr)}
                  </p>
                </div>

                {addr.mapsUrl && (
                  <a
                    href={addr.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Buka Lokasi di Google Maps
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {addressModalOpen && (
        <AddressFormModal
          key={editingAddress?.id ?? "new"}
          editingAddress={editingAddress}
          defaultRecipientName={user.fullname}
          defaultIsDefault={addresses.length === 0}
          onClose={() => {
            setAddressModalOpen(false);
            setEditingAddress(null);
          }}
          onSaved={(message) => {
            onMessage(message);
            setAddressModalOpen(false);
            setEditingAddress(null);
            onRefresh();
          }}
        />
      )}
    </>
  );
}
