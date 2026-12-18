"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  MessageSquare,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Tag,
  Truck,
} from "lucide-react";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";

interface ProductImage {
  id: number;
  url: string;
  alt: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  price: number;
  stock: number;
  imageUrl: string | null;
}

interface ProductDetail {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  stock: number;
  rating: string | null;
  imageUrl: string | null;
  isFeatured: boolean;
  brand?: { id: number; name: string; logoUrl: string | null } | null;
  category?: { id: number; name: string } | null;
  images: ProductImage[];
  variants: ProductVariant[];
}

interface ProductReviewItem {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewerName: string;
  reviewerUsername: string;
}

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? "";
  const router = useRouter();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const { settings } = useStoreSettings();
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
    null
  );
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  const [submitting, setSubmitting] = useState<"cart" | "buy" | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cartCountOverride, setCartCountOverride] = useState<
    number | undefined
  >(undefined);
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [reviewTotal, setReviewTotal] = useState(0);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;

    fetch(`/api/products/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.data) {
          throw new Error(json.message ?? "Produk tidak ditemukan");
        }
        return json.data as ProductDetail;
      })
      .then((data) => {
        if (cancelled) return;
        setProduct(data);
        setNotFoundError(null);

        if (data.variants && data.variants.length > 0) {
          const defaultVariant =
            data.variants.find((v) => v.stock > 0) ?? data.variants[0];
          setSelectedVariantId(defaultVariant.id);
          setActiveImage(
            defaultVariant.imageUrl ||
              data.images?.[0]?.url ||
              data.imageUrl ||
              ""
          );
        } else {
          setSelectedVariantId(null);
          const primaryImg =
            data.images?.find((img) => img.isPrimary)?.url ||
            data.images?.[0]?.url ||
            data.imageUrl ||
            "";
          setActiveImage(primaryImg);
        }

        return fetch(`/api/reviews?productId=${data.id}&limit=20`)
          .then((r) => (r.ok ? r.json() : null))
          .then((revJson) => {
            if (cancelled || !revJson) return;
            setReviews(revJson.data ?? []);
            setReviewTotal(revJson.meta?.total ?? 0);
          })
          .catch(() => {});
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setProduct(null);
        setNotFoundError(
          err instanceof Error ? err.message : "Produk tidak ditemukan"
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const hasVariants = (product?.variants?.length ?? 0) > 0;

  const selectedVariant = useMemo(() => {
    if (!product || !hasVariants || selectedVariantId == null) return null;
    return product.variants.find((v) => v.id === selectedVariantId) ?? null;
  }, [product, hasVariants, selectedVariantId]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const urls: string[] = [];
    const pushUnique = (url: string | null | undefined) => {
      if (url && !urls.includes(url)) urls.push(url);
    };

    for (const img of product.images ?? []) {
      pushUnique(img.url);
    }
    pushUnique(product.imageUrl);
    for (const v of product.variants ?? []) {
      pushUnique(v.imageUrl);
    }

    return urls;
  }, [product]);

  const displayPrice = selectedVariant ? selectedVariant.price : (product?.price ?? 0);
  const displayStock = selectedVariant ? selectedVariant.stock : (product?.stock ?? 0);
  const displayedImage =
    activeImage ||
    selectedVariant?.imageUrl ||
    galleryImages[0] ||
    null;

  const handleSelectVariant = (variant: ProductVariant) => {
    setSelectedVariantId(variant.id);
    setActionError(null);
    setQuantity((prev) => {
      if (variant.stock <= 0) return 1;
      return Math.min(prev, variant.stock);
    });
    if (variant.imageUrl) {
      setActiveImage(variant.imageUrl);
    }
  };

  const refreshNavbarCartCount = async () => {
    try {
      const res = await fetch("/api/cart");
      if (res.ok) {
        const json = await res.json();
        const rows = (json.data ?? []) as Array<{ quantity: number }>;
        const total = rows.reduce((sum, item) => sum + item.quantity, 0);
        setCartCountOverride(total);
      }
    } catch {
      // Ignore cart badge refresh errors
    }
  };

  const handleAddToCart = async (mode: "cart" | "buy") => {
    if (!product) return;
    setActionError(null);

    if (hasVariants && !selectedVariant) {
      setActionError("Silakan pilih varian produk terlebih dahulu");
      return;
    }

    if (displayStock <= 0) {
      setActionError("Stok produk sedang habis");
      return;
    }

    setSubmitting(mode);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantId: selectedVariant ? selectedVariant.id : null,
          quantity,
        }),
      });

      if (res.status === 401) {
        router.push("/login");
        return;
      }

      const json = await res.json();
      if (!res.ok) {
        setActionError(json.message ?? "Gagal menambahkan ke keranjang");
        return;
      }

      await refreshNavbarCartCount();

      if (mode === "buy") {
        router.push("/cart");
        return;
      }

      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 1800);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <Navbar cartCountOverride={cartCountOverride} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="breadcrumbs text-sm">
            <ul>
              <li>
                <Link href="/">Beranda</Link>
              </li>
              <li>
                <Link href="/toko">Katalog</Link>
              </li>
              {product && (
                <li className="max-w-xs truncate font-medium text-base-content">
                  {product.name}
                </li>
              )}
            </ul>
          </div>

          <Link href="/toko" className="btn btn-ghost btn-sm gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Katalog
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <div className="skeleton h-96 w-full rounded-box" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="skeleton h-20 w-full rounded-box" />
                ))}
              </div>
            </div>
            <div className="space-y-4 lg:col-span-6">
              <div className="skeleton h-8 w-1/3 rounded-box" />
              <div className="skeleton h-10 w-3/4 rounded-box" />
              <div className="skeleton h-12 w-1/2 rounded-box" />
              <div className="skeleton h-40 w-full rounded-box" />
            </div>
          </div>
        ) : notFoundError || !product ? (
          <div className="card card-border border-dashed bg-base-100 py-16 text-center">
            <div className="card-body items-center">
              <Package className="mb-2 h-12 w-12 text-base-content/30" />
              <h1 className="text-xl font-bold">Produk Tidak Ditemukan</h1>
              <p className="text-sm text-base-content/60">
                {notFoundError ??
                  "Produk yang Anda cari tidak tersedia atau telah dihapus."}
              </p>
              <Link href="/toko" className="btn btn-primary btn-sm mt-4">
                Jelajahi Katalog
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left: Image Gallery */}
            <div className="space-y-4 lg:col-span-6">
              <div className="card card-border overflow-hidden bg-base-100 shadow-sm">
                <figure className="relative flex h-96 items-center justify-center bg-base-200/70 p-8 sm:h-110">
                  {displayedImage ? (
                    <img
                      src={displayedImage}
                      alt={product.name}
                      className="max-h-full w-auto object-contain transition-all duration-300"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-base-content/25">
                      <Package className="h-20 w-20" />
                    </div>
                  )}
                  {displayStock <= 0 && (
                    <span className="badge badge-error absolute left-4 top-4 font-semibold">
                      Stok Habis
                    </span>
                  )}
                  {product.brand?.name && (
                    <span className="badge badge-ghost absolute right-4 top-4 bg-base-100/90 font-medium shadow-xs">
                      {product.brand.name}
                    </span>
                  )}
                </figure>
              </div>

              {galleryImages.length > 1 && (
                <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
                  {galleryImages.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setActiveImage(url)}
                      className={`flex h-20 items-center justify-center overflow-hidden rounded-box border bg-base-100 p-2 transition ${
                        displayedImage === url
                          ? "border-primary ring-2 ring-primary/30"
                          : "border-base-300 hover:border-primary/50"
                      }`}
                    >
                      <img
                        src={url}
                        alt={`${product.name} ${idx + 1}`}
                        className="max-h-full w-auto object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Product Info & Variant Selector */}
            <div className="lg:col-span-6">
              <div className="card card-border bg-base-100 shadow-sm">
                <div className="card-body gap-5 p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {product.category?.name && (
                        <span className="badge badge-soft badge-primary badge-sm font-semibold uppercase tracking-wider">
                          {product.category.name}
                        </span>
                      )}
                      {product.brand?.name && (
                        <span className="badge badge-outline badge-sm font-medium">
                          {product.brand.name}
                        </span>
                      )}
                    </div>
                    <span className="badge badge-soft badge-warning badge-sm gap-1 font-semibold">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {product.rating ?? "5.0"}
                    </span>
                  </div>

                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {product.name}
                    </h1>
                    {selectedVariant && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-base-content/60">
                        <Tag className="h-3.5 w-3.5" />
                        SKU:{" "}
                        <span className="font-mono font-semibold text-base-content/80">
                          {selectedVariant.sku}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-3 rounded-box bg-base-200/70 px-4 py-3.5">
                    <span className="text-3xl font-extrabold text-primary">
                      {formatCurrency(displayPrice)}
                    </span>
                    <span
                      className={`badge badge-sm font-semibold ${
                        displayStock > 0
                          ? "badge-soft badge-success"
                          : "badge-soft badge-error"
                      }`}
                    >
                      {displayStock > 0
                        ? `Stok tersedia: ${displayStock}`
                        : "Stok habis"}
                    </span>
                  </div>

                  {/* Variant Selector */}
                  {hasVariants && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">
                          Pilih Varian
                        </span>
                        {selectedVariant && (
                          <span className="text-xs font-medium text-primary">
                            Dipilih: {selectedVariant.name}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {product.variants.map((variant) => {
                          const isSelected = variant.id === selectedVariantId;
                          const isOutOfStock = variant.stock <= 0;
                          const attrEntries = Object.entries(
                            variant.attributes ?? {}
                          );

                          return (
                            <button
                              key={variant.id}
                              type="button"
                              onClick={() => handleSelectVariant(variant)}
                              className={`flex flex-col items-start gap-1 rounded-box border p-3 text-left transition ${
                                isSelected
                                  ? "border-primary bg-primary/5 ring-2 ring-primary/25"
                                  : isOutOfStock
                                    ? "border-base-300 bg-base-200/50 opacity-60 hover:opacity-80"
                                    : "border-base-300 bg-base-100 hover:border-primary/60"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-2">
                                <span className="text-sm font-semibold">
                                  {variant.name}
                                </span>
                                <span className="text-xs font-bold text-primary">
                                  {formatCurrency(variant.price)}
                                </span>
                              </div>

                              {attrEntries.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {attrEntries.map(([k, v]) => (
                                    <span
                                      key={k}
                                      className="badge badge-ghost badge-xs"
                                    >
                                      {k}: {v}
                                    </span>
                                  ))}
                                </div>
                              )}

                              <span
                                className={`text-[11px] ${
                                  isOutOfStock
                                    ? "font-medium text-error"
                                    : "text-base-content/60"
                                }`}
                              >
                                {isOutOfStock
                                  ? "Habis"
                                  : `Stok: ${variant.stock}`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quantity Stepper */}
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-semibold">Jumlah</span>
                    <div className="flex items-center gap-3">
                      <div className="join border border-base-300">
                        <button
                          type="button"
                          disabled={quantity <= 1 || displayStock <= 0}
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="btn btn-ghost btn-sm join-item px-3"
                          aria-label="Kurangi jumlah"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="join-item flex w-12 items-center justify-center text-sm font-bold">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={
                            displayStock <= 0 || quantity >= displayStock
                          }
                          onClick={() =>
                            setQuantity((q) => Math.min(displayStock, q + 1))
                          }
                          className="btn btn-ghost btn-sm join-item px-3"
                          aria-label="Tambah jumlah"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {actionError && (
                    <div className="alert alert-error alert-soft text-xs font-medium">
                      <span>{actionError}</span>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={submitting !== null || displayStock <= 0}
                      onClick={() => handleAddToCart("cart")}
                      className={`btn ${
                        addedFeedback ? "btn-success" : "btn-outline btn-primary"
                      }`}
                    >
                      {submitting === "cart" ? (
                        <>
                          <span className="loading loading-spinner loading-xs" />
                          Menambahkan...
                        </>
                      ) : addedFeedback ? (
                        <>
                          <Check className="h-4 w-4" />
                          Ditambahkan
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4" />
                          Tambah ke Keranjang
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={submitting !== null || displayStock <= 0}
                      onClick={() => handleAddToCart("buy")}
                      className="btn btn-primary"
                    >
                      {submitting === "buy" ? (
                        <>
                          <span className="loading loading-spinner loading-xs" />
                          Memproses...
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4 w-4" />
                          Beli Sekarang
                        </>
                      )}
                    </button>
                  </div>

                  {/* Description */}
                  <div className="divider my-0" />
                  <div className="space-y-2">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-base-content/70">
                      Deskripsi Produk
                    </h2>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-base-content/80">
                      {product.description ||
                        "Belum ada deskripsi untuk produk ini."}
                    </p>
                  </div>

                  {/* Trust badges */}
                  <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-base-content/70">
                    <div className="flex items-center gap-2 rounded-box bg-base-200/60 p-3">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
                      <span>100% Produk Original</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-box bg-base-200/60 p-3">
                      <Truck className="h-4 w-4 shrink-0 text-primary" />
                      <span>
                        {settings.shippingFee === 0
                          ? "Gratis Ongkir"
                          : `Ongkir Flat ${formatCurrency(settings.shippingFee)}`}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Verified Purchase Reviews */}
            <section className="lg:col-span-12">
              <div className="card card-border bg-base-100 shadow-sm">
                <div className="card-body gap-6 p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-base-200 pb-4">
                    <div className="flex items-center gap-2.5">
                      <MessageSquare className="h-5 w-5 text-primary" />
                      <div>
                        <h2 className="text-lg font-bold">
                          Ulasan Pembeli ({reviewTotal})
                        </h2>
                        <p className="text-xs text-base-content/60">
                          Hanya dari pembeli dengan transaksi selesai (Verified Purchase)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-box bg-warning/10 px-4 py-2">
                      <Star className="h-5 w-5 fill-warning text-warning" />
                      <span className="text-xl font-extrabold">
                        {product.rating ?? "5.0"}
                      </span>
                      <span className="text-xs text-base-content/60">/ 5.0</span>
                    </div>
                  </div>

                  {reviews.length === 0 ? (
                    <div className="py-8 text-center text-sm text-base-content/60">
                      Belum ada ulasan untuk produk ini. Selesaikan pesanan Anda untuk menjadi yang pertama mengulas!
                    </div>
                  ) : (
                    <div className="divide-y divide-base-200">
                      {reviews.map((rev) => (
                        <div key={rev.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold">
                                {rev.reviewerName}
                              </span>
                              <span className="badge badge-soft badge-success badge-xs gap-1 font-medium">
                                <BadgeCheck className="h-3 w-3" />
                                Pembelian Terverifikasi
                              </span>
                            </div>
                            <span className="text-xs text-base-content/50">
                              {formatDate(rev.createdAt)}
                            </span>
                          </div>

                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`h-4 w-4 ${
                                  star <= rev.rating
                                    ? "fill-warning text-warning"
                                    : "text-base-300"
                                }`}
                              />
                            ))}
                          </div>

                          {rev.comment && (
                            <p className="text-sm leading-relaxed text-base-content/80">
                              {rev.comment}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
