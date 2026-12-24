"use client";

import { useState } from "react";
import { X } from "lucide-react";
import {
  getCitiesByProvince,
  INDONESIA_PROVINCES,
} from "@/src/modules/addresses/client";
import { EMPTY_ADDRESS, type SavedAddress } from "./profile.contract";

interface AddressFormModalProps {
  editingAddress: SavedAddress | null;
  defaultRecipientName: string;
  defaultIsDefault: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AddressFormModal({
  editingAddress,
  defaultRecipientName,
  defaultIsDefault,
  onClose,
  onSaved,
}: AddressFormModalProps) {
  const isEditing = editingAddress !== null;
  const [addrForm, setAddrForm] = useState(() =>
    editingAddress
      ? {
          label: editingAddress.label,
          recipientName: editingAddress.recipientName,
          phone: editingAddress.phone,
          addressLine: editingAddress.addressLine,
          province: editingAddress.province ?? "",
          city: editingAddress.city,
          district: editingAddress.district ?? "",
          postalCode: editingAddress.postalCode,
          mapsUrl: editingAddress.mapsUrl ?? "",
          isDefault: editingAddress.isDefault,
        }
      : {
          ...EMPTY_ADDRESS,
          recipientName: defaultRecipientName,
          isDefault: defaultIsDefault,
        }
  );
  const [addrError, setAddrError] = useState<string | null>(null);
  const [savingAddr, setSavingAddr] = useState(false);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddr(true);
    setAddrError(null);
    try {
      const res = await fetch(
        isEditing ? `/api/addresses/${editingAddress.id}` : "/api/addresses",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(addrForm),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setAddrError(json.message ?? "Gagal menyimpan alamat");
        return;
      }
      onSaved(
        isEditing
          ? "Alamat berhasil diperbarui"
          : "Alamat baru berhasil disimpan"
      );
    } finally {
      setSavingAddr(false);
    }
  };

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-lg rounded-3xl">
        <div className="flex items-center justify-between border-b border-base-200 pb-3">
          <h3 className="text-lg font-extrabold">
            {isEditing ? "Edit Alamat" : "Tambah Alamat Baru"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-circle btn-sm"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveAddress} className="mt-4 space-y-3">
          {addrError && (
            <div
              role="alert"
              className="alert alert-error alert-soft rounded-2xl py-2 text-xs font-semibold"
            >
              <span>{addrError}</span>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Label Alamat
              </legend>
              <input
                type="text"
                required
                value={addrForm.label}
                onChange={(e) =>
                  setAddrForm({ ...addrForm, label: e.target.value })
                }
                placeholder="Rumah / Kantor"
                className="input input-bordered input-sm w-full rounded-xl"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                No. Telepon
              </legend>
              <input
                type="text"
                required
                value={addrForm.phone}
                onChange={(e) =>
                  setAddrForm({ ...addrForm, phone: e.target.value })
                }
                placeholder="08123456789"
                className="input input-bordered input-sm w-full rounded-xl"
              />
            </fieldset>
          </div>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Nama Penerima
            </legend>
            <input
              type="text"
              required
              value={addrForm.recipientName}
              onChange={(e) =>
                setAddrForm({
                  ...addrForm,
                  recipientName: e.target.value,
                })
              }
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </fieldset>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Provinsi
              </legend>
              <select
                required
                value={addrForm.province}
                onChange={(e) =>
                  setAddrForm({
                    ...addrForm,
                    province: e.target.value,
                    city: "",
                  })
                }
                className="select select-bordered select-sm w-full rounded-xl"
              >
                <option value="" disabled>
                  Pilih Provinsi
                </option>
                {INDONESIA_PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Kota/Kabupaten
              </legend>
              <select
                required
                disabled={!addrForm.province}
                value={addrForm.city}
                onChange={(e) =>
                  setAddrForm({ ...addrForm, city: e.target.value })
                }
                className="select select-bordered select-sm w-full rounded-xl"
              >
                <option value="" disabled>
                  {addrForm.province
                    ? "Pilih Kota/Kabupaten"
                    : "Pilih provinsi dulu"}
                </option>
                {addrForm.city &&
                  !getCitiesByProvince(addrForm.province).includes(
                    addrForm.city
                  ) && <option value={addrForm.city}>{addrForm.city}</option>}
                {getCitiesByProvince(addrForm.province).map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </fieldset>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Kecamatan
              </legend>
              <input
                type="text"
                required
                value={addrForm.district}
                onChange={(e) =>
                  setAddrForm({ ...addrForm, district: e.target.value })
                }
                placeholder="Kebayoran Baru"
                className="input input-bordered input-sm w-full rounded-xl"
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend text-xs font-bold">
                Kode Pos
              </legend>
              <input
                type="text"
                required
                value={addrForm.postalCode}
                onChange={(e) =>
                  setAddrForm({ ...addrForm, postalCode: e.target.value })
                }
                placeholder="12190"
                className="input input-bordered input-sm w-full rounded-xl"
              />
            </fieldset>
          </div>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Alamat Lengkap &amp; Patokan
            </legend>
            <textarea
              rows={2}
              required
              value={addrForm.addressLine}
              onChange={(e) =>
                setAddrForm({ ...addrForm, addressLine: e.target.value })
              }
              placeholder="Jl. Sudirman No. 12, RT 01/RW 02 (patokan: depan masjid)"
              className="textarea textarea-bordered textarea-sm w-full rounded-xl"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Link Google Maps (Opsional)
            </legend>
            <input
              type="url"
              value={addrForm.mapsUrl}
              onChange={(e) =>
                setAddrForm({ ...addrForm, mapsUrl: e.target.value })
              }
              placeholder="https://maps.app.goo.gl/..."
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </fieldset>

          <label className="label cursor-pointer justify-start gap-2.5 p-0 pt-1">
            <input
              type="checkbox"
              checked={addrForm.isDefault}
              onChange={(e) =>
                setAddrForm({ ...addrForm, isDefault: e.target.checked })
              }
              className="checkbox checkbox-primary checkbox-sm rounded-md"
            />
            <span className="text-sm font-medium">
              Jadikan alamat pengiriman utama
            </span>
          </label>

          <div className="modal-action">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm rounded-full"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingAddr}
              className="btn btn-primary btn-sm rounded-full px-5 font-bold"
            >
              {savingAddr
                ? "Menyimpan..."
                : isEditing
                  ? "Simpan Perubahan"
                  : "Simpan Alamat"}
            </button>
          </div>
        </form>
      </div>
      <div
        className="modal-backdrop bg-neutral/50 backdrop-blur-xs"
        onClick={onClose}
      />
    </div>
  );
}
