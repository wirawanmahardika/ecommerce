"use client";

import { Flame, Package } from "lucide-react";

interface ProductGalleryProps {
  productName: string;
  galleryImages: string[];
  displayedImage: string | null;
  displayStock: number;
  onSelectImage: (url: string) => void;
}

export default function ProductGallery({
  productName,
  galleryImages,
  displayedImage,
  displayStock,
  onSelectImage,
}: ProductGalleryProps) {
  const activeImageIndex = displayedImage
    ? Math.max(0, galleryImages.indexOf(displayedImage)) + 1
    : 0;

  return (
    <div className="flex flex-col-reverse gap-3.5 sm:flex-row lg:sticky lg:top-24 lg:col-span-7">
      {galleryImages.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 sm:w-20 sm:shrink-0 sm:flex-col sm:overflow-y-auto sm:pb-0">
          {galleryImages.map((url, idx) => {
            const active = displayedImage === url;
            return (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => onSelectImage(url)}
                className={`flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-base-100 p-2 transition-all sm:h-20 sm:w-20 ${
                  active
                    ? "border-primary ring-2 ring-primary/25"
                    : "border-base-300/80 opacity-75 hover:border-primary/50 hover:opacity-100"
                }`}
              >
                <img
                  src={url}
                  alt={`${productName} ${idx + 1}`}
                  className="max-h-full max-w-full object-contain"
                />
              </button>
            );
          })}
        </div>
      )}

      <div className="group relative flex aspect-square flex-1 items-center justify-center overflow-hidden rounded-3xl border border-base-300/85 bg-base-100 p-8 shadow-xs sm:p-12">
        <div className="pointer-events-none absolute inset-0 bg-radial from-base-200/40 to-transparent" />
        {displayedImage ? (
          <img
            src={displayedImage}
            alt={productName}
            className="relative z-10 max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <Package className="h-24 w-24 text-base-content/20" />
        )}

        {/* Floating Stage Badges */}
        <div className="absolute inset-x-4 top-4 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {displayStock <= 0 && (
              <span className="badge badge-error font-bold shadow-xs">
                Stok Habis
              </span>
            )}
            {displayStock > 0 && displayStock <= 5 && (
              <span className="badge badge-warning gap-1 font-bold shadow-xs">
                <Flame className="h-3.5 w-3.5" />
                Sisa {displayStock}
              </span>
            )}
          </div>
          {galleryImages.length > 1 && (
            <span className="rounded-full border border-base-300/80 bg-base-100/90 px-3 py-1 text-xs font-bold tabular-nums text-base-content/70 backdrop-blur-xs">
              {activeImageIndex} / {galleryImages.length}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
