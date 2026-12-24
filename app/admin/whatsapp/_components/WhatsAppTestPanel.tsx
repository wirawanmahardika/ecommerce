"use client";

import { FormEvent, useState } from "react";
import {
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useToast } from "@/src/shared/ui/ToastProvider";

interface WhatsAppTestPanelProps {
  connected: boolean;
}

export default function WhatsAppTestPanel({
  connected,
}: WhatsAppTestPanelProps) {
  const { toast } = useToast();
  const [testPhone, setTestPhone] = useState("");
  const [testMessage, setTestMessage] = useState(
    "Halo! Ini adalah pesan uji dari TokoSedia. Koneksi WhatsApp OTP berhasil terhubung."
  );
  const [sendingTest, setSendingTest] = useState(false);

  const handleSendTest = async (e: FormEvent) => {
    e.preventDefault();
    if (!testPhone.trim()) return;
    setSendingTest(true);
    try {
      const res = await fetch("/api/admin/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          phoneNumber: testPhone.trim(),
          message: testMessage.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.message ?? "Gagal mengirim pesan uji", "error");
        return;
      }
      toast(json.message ?? "Pesan uji berhasil dikirim", "success");
    } catch {
      toast("Terjadi kesalahan saat mengirim pesan uji", "error");
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="space-y-6 lg:col-span-5">
      <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2.5 border-b border-base-200 pb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MessageCircle className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold">Uji Kirim Pesan</h2>
            <p className="text-xs text-base-content/60">
              Pastikan pengiriman WhatsApp berjalan lancar
            </p>
          </div>
        </div>

        <form onSubmit={handleSendTest} className="space-y-3.5">
          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Nomor WhatsApp Tujuan
            </legend>
            <input
              type="tel"
              required
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="Contoh: 081234567890 atau 6281234567890"
              disabled={!connected}
              className="input input-bordered input-sm w-full rounded-xl"
            />
          </fieldset>

          <fieldset className="fieldset">
            <legend className="fieldset-legend text-xs font-bold">
              Isi Pesan Uji
            </legend>
            <textarea
              rows={3}
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
              disabled={!connected}
              className="textarea textarea-bordered w-full rounded-xl text-xs"
            />
          </fieldset>

          <button
            type="submit"
            disabled={!connected || sendingTest}
            className="btn btn-primary btn-sm w-full gap-2 rounded-full font-bold"
          >
            {sendingTest ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {sendingTest ? "Mengirim..." : "Kirim Pesan Uji"}
          </button>
        </form>
      </section>

      <section className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs">
        <div className="mb-3 flex items-center gap-2 text-sm font-extrabold">
          <ShieldCheck className="h-4.5 w-4.5 text-primary" />
          <span>Catatan Operasional &amp; Keamanan</span>
        </div>
        <ul className="space-y-2 text-xs text-base-content/70">
          <li className="flex items-start gap-2">
            <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              Disarankan menggunakan nomor WhatsApp khusus bisnis/toko (bukan
              nomor pribadi utama) untuk pengiriman OTP.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              Setiap kode OTP pelanggan disimpan dalam bentuk hash SHA-256,
              berlaku 5 menit, dibatasi 5 percobaan salah, dan dilindungi rate
              limiting.
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
