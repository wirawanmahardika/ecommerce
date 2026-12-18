"use client";

import Link from "next/link";
import { normalizeWhatsappHref } from "../lib/store-settings";
import { useStoreSettings } from "../ui/StoreSettingsProvider";

export default function Footer() {
  const { settings } = useStoreSettings();
  const whatsappHref = normalizeWhatsappHref(settings.whatsappNumber);
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto bg-neutral text-neutral-content">
      <div className="footer sm:footer-horizontal mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <aside className="max-w-xs space-y-2">
          <div className="flex items-center gap-2.5">
            <img
              src={settings.logoUrl || "/logo.svg"}
              alt={settings.storeName}
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span className="text-lg font-bold">{settings.storeName}</span>
          </div>
          {settings.storeDescription && (
            <p className="text-sm leading-relaxed text-neutral-content/70">
              {settings.storeDescription}
            </p>
          )}
          {settings.storeAddress && (
            <p className="pt-1 text-xs leading-relaxed text-neutral-content/60">
              {settings.storeAddress}
            </p>
          )}
        </aside>

        <nav>
          <h6 className="footer-title text-neutral-content">Navigasi</h6>
          <Link href="/" className="link link-hover text-neutral-content/75">
            Home
          </Link>
          <Link
            href="/toko"
            className="link link-hover text-neutral-content/75"
          >
            Katalog Produk
          </Link>
          <Link
            href="/cart"
            className="link link-hover text-neutral-content/75"
          >
            Keranjang Belanja
          </Link>
          <Link
            href="/profile"
            className="link link-hover text-neutral-content/75"
          >
            Profil &amp; Riwayat
          </Link>
        </nav>

        <nav>
          <h6 className="footer-title text-neutral-content">Hubungi Kami</h6>
          {settings.contactEmail && (
            <a
              href={`mailto:${settings.contactEmail}`}
              className="link link-hover text-sm text-neutral-content/75"
            >
              {settings.contactEmail}
            </a>
          )}
          {settings.contactPhone && (
            <span className="text-sm text-neutral-content/75">
              {settings.contactPhone}
            </span>
          )}
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="link link-hover text-sm text-neutral-content/75"
            >
              WhatsApp: {settings.whatsappNumber}
            </a>
          )}
          {(settings.instagramUrl || settings.tiktokUrl) && (
            <div className="flex flex-wrap gap-3 pt-1">
              {settings.instagramUrl && (
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link link-hover text-xs text-neutral-content/75"
                >
                  Instagram
                </a>
              )}
              {settings.tiktokUrl && (
                <a
                  href={settings.tiktokUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="link link-hover text-xs text-neutral-content/75"
                >
                  TikTok
                </a>
              )}
            </div>
          )}
        </nav>
      </div>
      <div className="border-t border-neutral-content/10 py-4 text-center text-xs text-neutral-content/60">
        &copy; {year} {settings.storeName}. All rights reserved.
      </div>
    </footer>
  );
}
