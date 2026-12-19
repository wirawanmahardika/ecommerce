"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronRight,
  CreditCard,
  Flame,
  Heart,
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
import { formatWeight } from "@/src/shared/lib/shipping";
import { formatCurrency, formatDate } from "@/src/shared/lib/utils";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import { ProductCard, type ProductItem } from "@/src/modules/catalog/client";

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
  weightGrams?: number | null;
  imageUrl: string | null;
}

interface ProductDetail {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  stock: number;
  weightGrams?: number;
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

function ProductDetailContent() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? "";
  const router = useRouter();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<ProductItem[]>([]);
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
  const [wishlisted, setWishlisted] = useState(false);
  const [togglingWishlist, setTogglingWishlist] = useState(false);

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

        const relatedPromise = data.category?.id
          ? fetch(`/api/products?categoryIds=${data.category.id}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((relJson) => {
                if (cancelled || !relJson?.data) return;
                const others = (relJson.data as ProductItem[])
                  .filter((p) => p.id !== data.id)
                  .slice(0, 4);
                setRelated(others);
              })
              .catch(() => {})
          : Promise.resolve();

        const reviewsPromise = fetch(
          `/api/reviews?productId=${data.id}&limit=20`
        )
          .then((r) => (r.ok ? r.json() : null))
          .then((revJson) => {
            if (cancelled || !revJson) return;
            setReviews(revJson.data ?? []);
            setReviewTotal(revJson.meta?.total ?? 0);
          })
          .catch(() => {});

        const wishlistPromise = fetch("/api/wishlist?idsOnly=true")
          .then((r) => (r.ok ? r.json() : null))
          .then((wJson) => {
            if (cancelled || !Array.isArray(wJson?.data)) return;
            setWishlisted((wJson.data as number[]).includes(data.id));
          })
          .catch(() => {});

        return Promise.all([relatedPromise, reviewsPromise, wishlistPromise]);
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

  const displayPrice = selectedVariant
    ? selectedVariant.price
    : (product?.price ?? 0);
  const displayStock = selectedVariant
    ? selectedVariant.stock
    : (product?.stock ?? 0);
  const displayWeightGrams =
    selectedVariant?.weightGrams ?? product?.weightGrams ?? 500;
  const displayedImage =
    activeImage || selectedVariant?.imageUrl || galleryImages[0] || null;

  const ratingDistribution = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const rev of reviews) {
      const r = Math.min(5, Math.max(1, Math.round(rev.rating)));
      counts[r] = (counts[r] ?? 0) + 1;
    }
    return [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: counts[star] ?? 0,
      pct:
        reviews.length > 0
          ? Math.round(((counts[star] ?? 0) / reviews.length) * 100)
          : 0,
    }));
  }, [reviews]);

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
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("tokosedia:cart-updated"));
    }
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
        const addedCartId = json.data?.id ?? json.data?.item?.id;
        router.push(
          addedCartId ? `/cart?select=${addedCartId}` : "/cart"
        );
        return;
      }

      setAddedFeedback(true);
      setTimeout(() => setAddedFeedback(false), 1800);
    } finally {
      setSubmitting(null);
    }
  };

  const handleToggleWishlist = async () => {
    if (!product || togglingWishlist) return;
    setTogglingWishlist(true);
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        const json = await res.json();
        setWishlisted(Boolean(json.data?.wishlisted));
      }
    } finally {
      setTogglingWishlist(false);
    }
  };

  const activeImageIndex = displayedImage
    ? Math.max(0, galleryImages.indexOf(displayedImage)) + 1
    : 0;

  return (
    <div className="flex min-h-screen flex-col bg-base-200 pb-20 lg:pb-0">
      <Navbar cartCountOverride={cartCountOverride} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Top Breadcrumb Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-base-content/55">
            <Link href="/" className="hover:text-primary">
              Beranda
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link href="/toko" className="hover:text-primary">
              Katalog
            </Link>
            {product?.category && (
              <>
                <ChevronRight className="h-3.5 w-3.5" />
                <Link
                  href={`/toko?categoryId=${product.category.id}`}
                  className="capitalize hover:text-primary"
                >
                  {product.category.name}
                </Link>
              </>
            )}
            {product && (
              <>
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="max-w-52 truncate font-semibold text-base-content sm:max-w-xs">
                  {product.name}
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

        {loading ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div className="skeleton aspect-square w-full rounded-3xl" />
            </div>
            <div className="space-y-4 lg:col-span-5">
              <div className="skeleton h-8 w-1/3 rounded-xl" />
              <div className="skeleton h-12 w-4/5 rounded-xl" />
              <div className="skeleton h-16 w-full rounded-2xl" />
              <div className="skeleton h-52 w-full rounded-2xl" />
            </div>
          </div>
        ) : notFoundError || !product ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-base-300 bg-base-100 px-6 py-20 text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-base-200 text-base-content/30">
              <Package className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-extrabold">Produk Tidak Ditemukan</h1>
            <p className="mt-1 max-w-md text-sm text-base-content/60">
              {notFoundError ??
                "Produk yang Anda cari tidak tersedia atau telah dihapus dari katalog."}
            </p>
            <Link
              href="/toko"
              className="btn btn-primary btn-sm mt-5 rounded-full px-6 font-semibold"
            >
              Jelajahi Katalog
            </Link>
          </div>
        ) : (
          <div className="space-y-12">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {/* Left: Editorial Gallery with Thumbnail Rail */}
              <div className="flex flex-col-reverse gap-3.5 sm:flex-row lg:sticky lg:top-24 lg:col-span-7">
                {galleryImages.length > 1 && (
                  <div className="flex gap-2.5 overflow-x-auto pb-1 sm:w-20 sm:shrink-0 sm:flex-col sm:overflow-y-auto sm:pb-0">
                    {galleryImages.map((url, idx) => {
                      const active = displayedImage === url;
                      return (
                        <button
                          key={`${url}-${idx}`}
                          type="button"
                          onClick={() => setActiveImage(url)}
                          className={`flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-base-100 p-2 transition-all sm:h-20 sm:w-20 ${
                            active
                              ? "border-primary ring-2 ring-primary/25"
                              : "border-base-300/80 opacity-75 hover:border-primary/50 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={url}
                            alt={`${product.name} ${idx + 1}`}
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
                      alt={product.name}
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

              {/* Right: Sticky Purchase & Detail Box */}
              <div className="space-y-5 lg:col-span-5">
                <div className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-7">
                  {/* Category + Brand + Rating Link */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {product.category && (
                        <Link
                          href={`/toko?categoryId=${product.category.id}`}
                          className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary transition hover:bg-primary/20"
                        >
                          {product.category.name}
                        </Link>
                      )}
                      {product.brand?.name && (
                        <span className="rounded-full border border-base-300 px-3 py-1 text-xs font-semibold text-base-content/75">
                          {product.brand.name}
                        </span>
                      )}
                    </div>

                    <a
                      href="#ulasan"
                      className="inline-flex items-center gap-1.5 rounded-full bg-warning/12 px-3 py-1 text-xs font-bold text-warning transition hover:bg-warning/20"
                    >
                      <Star className="h-3.5 w-3.5 fill-current" />
                      <span className="tabular-nums">
                        {product.rating ?? "5.0"}
                      </span>
                      <span className="text-base-content/55">
                        ({reviewTotal})
                      </span>
                    </a>
                  </div>

                  {/* Title & SKU */}
                  <div className="mt-4">
                    <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-base-content sm:text-3xl">
                      {product.name}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedVariant && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-base-200 px-2.5 py-1 text-xs text-base-content/65">
                          <Tag className="h-3 w-3 text-primary" />
                          <span>SKU:</span>
                          <span className="font-mono font-bold text-base-content">
                            {selectedVariant.sku}
                          </span>
                        </p>
                      )}
                      <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-base-200 px-2.5 py-1 text-xs font-medium text-base-content/65">
                        Berat: {formatWeight(displayWeightGrams)}
                      </p>
                    </div>
                  </div>

                  {/* Price Showcase */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-base-200 bg-base-200/65 px-4 py-4">
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                        Harga Satuan
                      </span>
                      <span className="text-3xl font-extrabold tracking-tight text-primary tabular-nums">
                        {formatCurrency(displayPrice)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span
                        className={`badge badge-sm font-bold ${
                          displayStock > 0
                            ? "badge-soft badge-success"
                            : "badge-soft badge-error"
                        }`}
                      >
                        {displayStock > 0
                          ? `Tersedia ${displayStock} unit`
                          : "Stok Habis"}
                      </span>
                      {quantity > 1 && displayStock > 0 && (
                        <p className="mt-1 text-xs font-semibold text-base-content/65 tabular-nums">
                          Total: {formatCurrency(displayPrice * quantity)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Variant Selector */}
                  {hasVariants && (
                    <div className="mt-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-widest text-base-content/60">
                          Pilih Varian ({product.variants.length})
                        </span>
                        {selectedVariant && (
                          <span className="text-xs font-bold text-primary">
                            {selectedVariant.name}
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
                              className={`relative flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-all ${
                                isSelected
                                  ? "border-primary bg-primary/6 ring-2 ring-primary/20"
                                  : isOutOfStock
                                    ? "border-base-300/70 bg-base-200/50 opacity-60 hover:opacity-85"
                                    : "border-base-300 bg-base-100 hover:border-primary/50"
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-2">
                                <span className="text-sm font-bold text-base-content">
                                  {variant.name}
                                </span>
                                {isSelected && (
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </div>

                              {attrEntries.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {attrEntries.map(([k, v]) => (
                                    <span
                                      key={k}
                                      className="rounded-md bg-base-200 px-2 py-0.5 text-[11px] font-medium text-base-content/70"
                                    >
                                      {k}: {v}
                                    </span>
                                  ))}
                                </div>
                              )}

                              <div className="mt-0.5 flex w-full items-center justify-between text-xs">
                                <span className="font-bold text-primary tabular-nums">
                                  {formatCurrency(variant.price)}
                                </span>
                                <span
                                  className={
                                    isOutOfStock
                                      ? "font-bold text-error"
                                      : "text-base-content/55 tabular-nums"
                                  }
                                >
                                  {isOutOfStock
                                    ? "Habis"
                                    : `Stok ${variant.stock}`}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Quantity Stepper */}
                  <div className="mt-6 flex items-center justify-between rounded-2xl border border-base-200 px-4 py-3">
                    <div>
                      <span className="block text-sm font-bold">
                        Kuantitas Beli
                      </span>
                      <span className="text-xs text-base-content/55">
                        Maks. {Math.max(0, displayStock)} unit
                      </span>
                    </div>

                    <div className="inline-flex items-center rounded-full border border-base-300 bg-base-200/60 p-1">
                      <button
                        type="button"
                        disabled={quantity <= 1 || displayStock <= 0}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="btn btn-ghost btn-circle btn-xs"
                        aria-label="Kurangi jumlah"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm font-extrabold tabular-nums">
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
                        className="btn btn-ghost btn-circle btn-xs"
                        aria-label="Tambah jumlah"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {actionError && (
                    <div className="alert alert-error alert-soft mt-4 rounded-2xl text-xs font-semibold">
                      <span>{actionError}</span>
                    </div>
                  )}

                  {/* Desktop & Tablet Primary CTA Buttons */}
                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={submitting !== null || displayStock <= 0}
                      onClick={() => handleAddToCart("cart")}
                      className={`btn h-12 rounded-2xl font-bold ${
                        addedFeedback
                          ? "btn-success text-success-content"
                          : "btn-outline border-base-300 hover:border-primary hover:bg-primary/10 hover:text-primary"
                      }`}
                    >
                      {submitting === "cart" ? (
                        <>
                          <span className="loading loading-spinner loading-xs" />
                          Menambahkan...
                        </>
                      ) : addedFeedback ? (
                        <>
                          <Check className="h-4.5 w-4.5" />
                          Masuk Keranjang
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4.5 w-4.5" />
                          + Keranjang
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={submitting !== null || displayStock <= 0}
                      onClick={() => handleAddToCart("buy")}
                      className="btn btn-primary h-12 rounded-2xl font-bold shadow-md shadow-primary/20"
                    >
                      {submitting === "buy" ? (
                        <>
                          <span className="loading loading-spinner loading-xs" />
                          Memproses...
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-4.5 w-4.5" />
                          Beli Sekarang
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={togglingWishlist}
                    onClick={handleToggleWishlist}
                    className={`btn btn-sm mt-3 h-10 w-full gap-2 rounded-2xl font-bold ${
                      wishlisted
                        ? "btn-soft btn-error"
                        : "btn-ghost border border-base-300"
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${wishlisted ? "fill-current" : ""}`}
                    />
                    {wishlisted ? "Tersimpan di Wishlist" : "Simpan ke Wishlist"}
                  </button>

                  {/* Guarantees Grid */}
                  <div className="mt-6 grid grid-cols-1 gap-2.5 border-t border-base-200 pt-5 text-xs sm:grid-cols-3">
                    <div className="flex items-center gap-2 rounded-xl bg-base-200/60 p-2.5 text-base-content/75">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
                      <span className="font-semibold">100% Original</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-base-200/60 p-2.5 text-base-content/75">
                      <Truck className="h-4 w-4 shrink-0 text-primary" />
                      <span className="font-semibold tabular-nums">
                        {settings.shippingFee === 0
                          ? "Gratis Ongkir"
                          : `Ongkir ${formatCurrency(settings.shippingFee)}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-base-200/60 p-2.5 text-base-content/75">
                      <CreditCard className="h-4 w-4 shrink-0 text-accent" />
                      <span className="font-semibold">COD / TF / QRIS</span>
                    </div>
                  </div>
                </div>

                {/* Product Story / Description Card */}
                <div className="rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs">
                  <h2 className="text-xs font-bold uppercase tracking-widest text-base-content/50">
                    Detail &amp; Deskripsi Produk
                  </h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-base-content/80">
                    {product.description ||
                      "Produk koleksi resmi berkualitas tinggi, nyaman digunakan untuk aktivitas harian maupun gaya kasual."}
                  </p>
                </div>
              </div>
            </div>

            {/* Verified Purchase Reviews & Rating Breakdown */}
            <section
              id="ulasan"
              className="scroll-mt-24 rounded-3xl border border-base-300/85 bg-base-100 p-6 shadow-xs sm:p-8"
            >
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold sm:text-xl">
                      Ulasan Pembeli Terverifikasi
                    </h2>
                    <p className="text-xs text-base-content/60">
                      Seluruh ulasan berasal dari pelanggan dengan pesanan
                      selesai
                    </p>
                  </div>
                </div>
                <span className="badge badge-soft badge-success gap-1.5 py-3 font-semibold">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  100% Transaksi Asli
                </span>
              </div>

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Score Summary & Distribution */}
                <div className="rounded-2xl bg-base-200/65 p-6 lg:col-span-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-extrabold tracking-tight text-base-content tabular-nums">
                      {product.rating ?? "5.0"}
                    </span>
                    <span className="text-sm font-semibold text-base-content/50">
                      / 5.0
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className="h-4.5 w-4.5 fill-warning text-warning"
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-xs font-medium text-base-content/60">
                    Berdasarkan {reviewTotal} ulasan terverifikasi
                  </p>

                  <div className="mt-5 space-y-2">
                    {ratingDistribution.map((row) => (
                      <div
                        key={row.star}
                        className="flex items-center gap-2.5 text-xs"
                      >
                        <span className="flex w-8 shrink-0 items-center gap-1 font-bold tabular-nums">
                          {row.star}
                          <Star className="h-3 w-3 fill-warning text-warning" />
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-base-300">
                          <div
                            className="h-full rounded-full bg-warning transition-all"
                            style={{ width: `${row.pct}%` }}
                          />
                        </div>
                        <span className="w-7 text-right font-medium text-base-content/55 tabular-nums">
                          {row.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Review List */}
                <div className="lg:col-span-8">
                  {reviews.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-base-300 px-6 py-12 text-center">
                      <Star className="mb-2 h-8 w-8 text-base-content/25" />
                      <p className="text-sm font-bold">
                        Belum ada ulasan tertulis
                      </p>
                      <p className="mt-1 max-w-sm text-xs text-base-content/60">
                        Beli produk ini dan bagikan pengalaman Anda melalui
                        halaman Pesanan Saya setelah pesanan selesai!
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-base-200">
                      {reviews.map((rev) => {
                        const initials = rev.reviewerName
                          .split(" ")
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase();
                        return (
                          <article
                            key={rev.id}
                            className="space-y-2.5 py-5 first:pt-0 last:pb-0"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/12 text-xs font-bold text-primary">
                                  {initials}
                                </div>
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-bold">
                                      {rev.reviewerName}
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">
                                      <BadgeCheck className="h-3 w-3" />
                                      Terverifikasi
                                    </span>
                                  </div>
                                  <span className="text-[11px] text-base-content/50">
                                    {formatDate(rev.createdAt)}
                                  </span>
                                </div>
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
                            </div>

                            {rev.comment && (
                              <p className="pl-12 text-sm leading-relaxed text-base-content/80">
                                {rev.comment}
                              </p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Related Products */}
            {related.length > 0 && (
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
                  {product.category && (
                    <Link
                      href={`/toko?categoryId=${product.category.id}`}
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
            )}
          </div>
        )}
      </main>

      {/* Mobile Sticky Quick-Buy Action Bar (sits cleanly above mobile bottom dock) */}
      {!loading && product && (
        <div className="fixed inset-x-0 bottom-15.5 z-30 border-t border-base-300 bg-base-100/95 px-4 py-2.5 shadow-lg backdrop-blur-md sm:hidden">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block truncate text-[11px] font-medium text-base-content/60">
                {selectedVariant ? selectedVariant.name : product.name}
              </span>
              <span className="text-base font-extrabold text-primary tabular-nums">
                {formatCurrency(displayPrice * quantity)}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                disabled={submitting !== null || displayStock <= 0}
                onClick={() => handleAddToCart("cart")}
                aria-label="Tambah ke Keranjang"
                className="btn btn-outline btn-sm h-10 rounded-xl border-base-300 px-3"
              >
                {addedFeedback ? (
                  <Check className="h-4 w-4 text-success" />
                ) : (
                  <ShoppingCart className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                disabled={submitting !== null || displayStock <= 0}
                onClick={() => handleAddToCart("buy")}
                className="btn btn-primary btn-sm h-10 rounded-xl px-4 font-bold"
              >
                Beli Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-base-200">
          <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="skeleton aspect-square w-full rounded-3xl lg:col-span-6" />
              <div className="space-y-4 lg:col-span-6">
                <div className="skeleton h-8 w-2/3 rounded-xl" />
                <div className="skeleton h-10 w-1/3 rounded-xl" />
                <div className="skeleton h-40 w-full rounded-2xl" />
              </div>
            </div>
          </div>
        </div>
      }
    >
      <ProductDetailContent />
    </Suspense>
  );
}
