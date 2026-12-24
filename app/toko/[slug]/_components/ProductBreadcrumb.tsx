"use client";

import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";

interface ProductBreadcrumbProps {
  category?: { id: number; name: string } | null;
  productName?: string;
}

export default function ProductBreadcrumb({
  category,
  productName,
}: ProductBreadcrumbProps) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-base-content/55">
        <Link href="/" className="hover:text-primary">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href="/toko" className="hover:text-primary">
          Katalog
        </Link>
        {category && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link
              href={`/toko?categoryId=${category.id}`}
              className="capitalize hover:text-primary"
            >
              {category.name}
            </Link>
          </>
        )}
        {productName && (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="max-w-52 truncate font-semibold text-base-content sm:max-w-xs">
              {productName}
            </span>
          </>
        )}
      </nav>

      <Link
        href="/toko"
        className="btn btn-ghost btn-xs sm:btn-sm gap-1.5 rounded-full"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke Katalog
      </Link>
    </div>
  );
}
