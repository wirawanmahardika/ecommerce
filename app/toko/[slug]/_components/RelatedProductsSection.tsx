"use client";

import Link from "next/link";
import { ProductCard, type ProductItem } from "@/src/modules/catalog/client";

interface RelatedProductsSectionProps {
  related: ProductItem[];
  categoryId?: number | null;
}

export default function RelatedProductsSection({
  related,
  categoryId,
}: RelatedProductsSectionProps) {
  if (related.length === 0) return null;

  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-primary">
            Rekomendasi Serupa
          </span>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
            Mungkin Anda Juga Suka
          </h2>
        </div>
        {categoryId && (
          <Link
            href={`/toko?categoryId=${categoryId}`}
            className="text-sm font-bold text-primary hover:underline"
          >
            Lihat Sekategori &rarr;
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {related.map((item) => (
          <ProductCard key={item.id} product={item} />
        ))}
      </div>
    </section>
  );
}
