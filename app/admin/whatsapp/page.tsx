"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import ConfirmModal from "@/src/shared/ui/ConfirmModal";
import { useToast } from "@/src/shared/ui/ToastProvider";
import type { WhatsAppStatusData } from "./_components/whatsapp-admin.contract";
import WhatsAppConnectionPanel from "./_components/WhatsAppConnectionPanel";
import WhatsAppTestPanel from "./_components/WhatsAppTestPanel";

export default function AdminWhatsAppPage() {
  const { toast } = useToast();
  const [wa, setWa] = useState<WhatsAppStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/whatsapp", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.data) {
        setWa(json.data);
      }
    } catch {
      // Abaikan gangguan polling sementara
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/whatsapp", { cache: "no-store" })
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (active && ok && json.data) {
          setWa(json.data);
        }
      })
      .catch(() => {
        // Abaikan gangguan jaringan awal
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!wa) return;
    const intervalMs =
      wa.status === "connecting" || wa.status === "qr" ? 2500 : 15000;
    const timer = setInterval(() => {
      fetchStatus();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [wa, fetchStatus]);

  const handleConnect = async (forceFresh = false) => {
    setConnecting(true);
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "connect", forceFresh }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal menghubungkan WhatsApp", "error");
        return;
      }
      if (json.data) {
        setWa(json.data);
      }
      toast(
        forceFresh
          ? "Membuat sesi QR baru..."
          : "Menginisialisasi koneksi WhatsApp...",
        "info"
      );
      setTimeout(() => {
        fetchStatus();
      }, 1500);
    } catch {
      toast("Terjadi kesalahan jaringan saat menghubungkan WhatsApp", "error");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal memutuskan koneksi WhatsApp", "error");
        return;
      }
      if (json.data) {
        setWa(json.data);
      }
      toast("Koneksi WhatsApp diputuskan dan sesi berhasil dihapus", "success");
      setConfirmDisconnectOpen(false);
    } catch {
      toast("Terjadi kesalahan saat memutuskan koneksi WhatsApp", "error");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Koneksi WhatsApp OTP
          </h1>
          <p className="mt-1 text-sm text-base-content/65">
            Hubungkan akun WhatsApp toko melalui QR Code untuk mengirim kode OTP
            verifikasi nomor pelanggan secara otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchStatus()}
          disabled={loading}
          className="btn btn-outline btn-sm gap-2 rounded-full"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Muat Ulang Status
        </button>
      </div>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center rounded-3xl border border-base-300/85 bg-base-100">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <WhatsAppConnectionPanel
            wa={wa}
            connecting={connecting}
            disconnecting={disconnecting}
            onConnect={handleConnect}
            onRequestDisconnect={() => setConfirmDisconnectOpen(true)}
          />
          <WhatsAppTestPanel connected={wa?.status === "connected"} />
        </div>
      )}

      <ConfirmModal
        open={confirmDisconnectOpen}
        title="Putuskan Koneksi WhatsApp?"
        description="Sesi WhatsApp yang tersimpan akan dihapus dan pengiriman OTP WhatsApp ke pelanggan akan berhenti hingga Anda scan QR ulang."
        confirmLabel="Ya, Putuskan"
        confirmTone="error"
        loading={disconnecting}
        onCancel={() => setConfirmDisconnectOpen(false)}
        onConfirm={handleDisconnect}
      />
    </div>
  );
}
