import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-auto bg-neutral text-neutral-content">
      <div className="footer sm:footer-horizontal mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <aside className="max-w-xs space-y-2">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.svg"
              alt="TokoSedia"
              className="h-8 w-8 rounded-lg"
            />
            <span className="text-lg font-bold">TokoSedia</span>
          </div>
          <p className="text-sm leading-relaxed text-neutral-content/70">
            Destinasi fashion modern dengan koleksi pilihan, pembayaran COD,
            Transfer Bank, &amp; QRIS, serta pengiriman cepat ke seluruh
            Indonesia.
          </p>
        </aside>

        <nav>
          <h6 className="footer-title text-neutral-content">Navigasi</h6>
          <Link href="/" className="link link-hover text-neutral-content/75">
            Home
          </Link>
          <Link href="/toko" className="link link-hover text-neutral-content/75">
            Katalog Produk
          </Link>
          <Link href="/cart" className="link link-hover text-neutral-content/75">
            Keranjang Belanja
          </Link>
          <Link
            href="/profile"
            className="link link-hover text-neutral-content/75"
          >
            Profil & Riwayat
          </Link>
        </nav>

        <nav>
          <h6 className="footer-title text-neutral-content">Hubungi Kami</h6>
          <span className="text-sm text-neutral-content/75">
            support@tokosedia.com
          </span>
          <span className="text-sm text-neutral-content/75">
            +62 812-3456-7890
          </span>
        </nav>
      </div>
      <div className="border-t border-neutral-content/10 py-4 text-center text-xs text-neutral-content/60">
        &copy; 2026 TokoSedia. All rights reserved.
      </div>
    </footer>
  );
}
