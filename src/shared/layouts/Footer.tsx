"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  QrCode,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { normalizeWhatsappHref } from "../lib/store-settings";
import { useStoreSettings } from "../ui/StoreSettingsProvider";

function WhatsappIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.031 2C6.51 2 2.02 6.49 2.02 12.01c0 1.77.46 3.49 1.34 5.01L2 22l5.12-1.34a9.97 9.97 0 0 0 4.91 1.29h.01c5.52 0 10.01-4.49 10.01-10.01A9.98 9.98 0 0 0 12.03 2Zm5.82 14.18c-.25.7-1.44 1.34-2 1.42-.51.08-1.16.11-1.88-.12-.44-.14-1-.33-1.72-.64-3.02-1.3-4.99-4.35-5.14-4.55-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.61-.38.81-.38.2 0 .41.01.58.02.19.01.44-.07.69.53.25.6.86 2.1.93 2.25.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.31-.13.61.18.3.79 1.31 1.7 2.12 1.17 1.04 2.15 1.37 2.45 1.52.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.68-.15.28.1 1.77.84 2.07.99.3.15.5.23.58.35.08.13.08.73-.17 1.43Z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TiktokIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.12V9.4a6.33 6.33 0 0 0-.86-.06A6.34 6.34 0 0 0 3.15 15.7a6.34 6.34 0 0 0 10.86 4.43A6.28 6.28 0 0 0 15.82 15.7V8.77a8.16 8.16 0 0 0 4.77 1.52V6.84a4.85 4.85 0 0 1-1-.15Z" />
    </svg>
  );
}

export default function Footer() {
  const { settings } = useStoreSettings();
  const whatsappHref = normalizeWhatsappHref(settings.whatsappNumber);
  const hasSocialLinks = Boolean(
    whatsappHref || settings.instagramUrl || settings.tiktokUrl
  );

  return (
    <footer className="mt-auto border-t border-neutral-content/10 bg-neutral pb-20 text-neutral-content lg:pb-0">
      {/* Editorial Top Strip */}
      <div className="border-b border-neutral-content/10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="max-w-xl space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-primary">
              {settings.storeName} Official Storefront
            </span>
            <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Belanja gaya pilihan dengan jaminan kualitas &amp; pembayaran
              aman.
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/toko"
              className="btn btn-primary rounded-full px-6 font-semibold"
            >
              Jelajahi Koleksi
              <ArrowUpRight className="h-4 w-4" />
            </Link>
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline rounded-full border-neutral-content/20 text-neutral-content hover:border-success hover:bg-success hover:text-success-content"
              >
                <WhatsappIcon className="h-4 w-4" />
                Chat WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Main Footer Grid */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center gap-3">
            <img
              src={settings.logoUrl || "/logo.svg"}
              alt={settings.storeName}
              className="h-10 w-10 rounded-xl border border-neutral-content/15 object-cover"
            />
            <div>
              <span className="block text-lg font-extrabold tracking-tight">
                {settings.storeName}
              </span>
              {settings.storeTagline && (
                <span className="block text-xs text-neutral-content/55">
                  {settings.storeTagline}
                </span>
              )}
            </div>
          </div>

          {settings.storeDescription && (
            <p className="max-w-md text-sm leading-relaxed text-neutral-content/70">
              {settings.storeDescription}
            </p>
          )}

          {settings.storeAddress && (
            <p className="flex max-w-md items-start gap-2 text-xs leading-relaxed text-neutral-content/60">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{settings.storeAddress}</span>
            </p>
          )}
        </div>

        <div className="space-y-3 lg:col-span-2">
          <h6 className="text-xs font-bold uppercase tracking-widest text-neutral-content/50">
            Eksplorasi
          </h6>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link
                href="/"
                className="text-neutral-content/75 transition hover:text-neutral-content"
              >
                Beranda Utama
              </Link>
            </li>
            <li>
              <Link
                href="/toko"
                className="text-neutral-content/75 transition hover:text-neutral-content"
              >
                Katalog Produk
              </Link>
            </li>
            <li>
              <Link
                href="/cart"
                className="text-neutral-content/75 transition hover:text-neutral-content"
              >
                Keranjang &amp; Checkout
              </Link>
            </li>
            <li>
              <Link
                href="/profile"
                className="text-neutral-content/75 transition hover:text-neutral-content"
              >
                Lacak Pesanan
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3 lg:col-span-2">
          <h6 className="text-xs font-bold uppercase tracking-widest text-neutral-content/50">
            Layanan
          </h6>
          <ul className="space-y-2.5 text-xs text-neutral-content/70">
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
              <span>100% Produk Original</span>
            </li>
            <li className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 shrink-0 text-accent" />
              <span>Transfer Bank &amp; COD</span>
            </li>
            <li className="flex items-center gap-2">
              <QrCode className="h-4 w-4 shrink-0 text-info" />
              <span>Pembayaran Instan QRIS</span>
            </li>
            <li className="flex items-center gap-2">
              <Truck className="h-4 w-4 shrink-0 text-primary" />
              <span>Resi Pengiriman Terlacak</span>
            </li>
          </ul>
        </div>

        <div className="space-y-3 lg:col-span-3">
          <h6 className="text-xs font-bold uppercase tracking-widest text-neutral-content/50">
            Hubungi Kami
          </h6>
          <div className="space-y-2.5 text-sm">
            {settings.contactEmail && (
              <a
                href={`mailto:${settings.contactEmail}`}
                className="flex items-center gap-2.5 text-neutral-content/75 transition hover:text-neutral-content"
              >
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate">{settings.contactEmail}</span>
              </a>
            )}
            {settings.contactPhone && (
              <div className="flex items-center gap-2.5 text-neutral-content/75">
                <Phone className="h-4 w-4 shrink-0 text-primary" />
                <span>{settings.contactPhone}</span>
              </div>
            )}
          </div>

          {hasSocialLinks && (
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="WhatsApp"
                  title={`WhatsApp: ${settings.whatsappNumber}`}
                  className="btn btn-circle btn-sm border-none bg-neutral-content/10 text-neutral-content hover:bg-success hover:text-success-content"
                >
                  <WhatsappIcon className="h-4 w-4" />
                </a>
              )}
              {settings.instagramUrl && (
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  title="Instagram"
                  className="btn btn-circle btn-sm border-none bg-neutral-content/10 text-neutral-content hover:bg-primary hover:text-primary-content"
                >
                  <InstagramIcon className="h-4 w-4" />
                </a>
              )}
              {settings.tiktokUrl && (
                <a
                  href={settings.tiktokUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="TikTok"
                  title="TikTok"
                  className="btn btn-circle btn-sm border-none bg-neutral-content/10 text-neutral-content hover:bg-primary hover:text-primary-content"
                >
                  <TiktokIcon className="h-4 w-4" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-neutral-content/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-neutral-content/50 sm:flex-row sm:px-6 lg:px-8">
          <p>&copy; 2026 {settings.storeName}. Hak cipta dilindungi.</p>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-neutral-content/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              COD
            </span>
            <span className="rounded-md border border-neutral-content/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              Bank Transfer
            </span>
            <span className="rounded-md border border-neutral-content/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              QRIS
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
