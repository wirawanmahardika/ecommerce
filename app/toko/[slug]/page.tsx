"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/src/shared/layouts/Navbar";
import Footer from "@/src/shared/layouts/Footer";
import { useStoreSettings } from "@/src/shared/ui/StoreSettingsProvider";
import type { ProductItem } from "@/src/modules/catalog/client";
import type {
  ProductDetail,
  ProductReviewItem,
  ProductVariant,
} from "./_components/product-detail.contract";
import ProductBreadcrumb from "./_components/ProductBreadcrumb";
import {
  ProductDetailSkeleton,
  ProductNotFoundState,
} from "./_components/ProductDetailStates";
import ProductGallery from "./_components/ProductGallery";
import ProductPurchaseBox from "./_components/ProductPurchaseBox";
import ProductReviewsSection from "./_components/ProductReviewsSection";
import RelatedProductsSection from "./_components/RelatedProductsSection";
import ProductMobileBuyBar from "./_components/ProductMobileBuyBar";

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
        router.push(addedCartId ? `/cart?select=${addedCartId}` : "/cart");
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

  return (
    <div className="flex min-h-screen flex-col bg-base-200 pb-20 lg:pb-0">
      <Navbar cartCountOverride={cartCountOverride} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProductBreadcrumb
          category={product?.category}
          productName={product?.name}
        />

        {loading ? (
          <ProductDetailSkeleton />
        ) : notFoundError || !product ? (
          <ProductNotFoundState message={notFoundError} />
        ) : (
          <div className="space-y-12">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              <ProductGallery
                productName={product.name}
                galleryImages={galleryImages}
                displayedImage={displayedImage}
                displayStock={displayStock}
                onSelectImage={setActiveImage}
              />

              <ProductPurchaseBox
                product={product}
                hasVariants={hasVariants}
                selectedVariantId={selectedVariantId}
                selectedVariant={selectedVariant}
                displayPrice={displayPrice}
                displayStock={displayStock}
                displayWeightGrams={displayWeightGrams}
                quantity={quantity}
                reviewTotal={reviewTotal}
                shippingFee={settings.shippingFee}
                submitting={submitting}
                addedFeedback={addedFeedback}
                actionError={actionError}
                wishlisted={wishlisted}
                togglingWishlist={togglingWishlist}
                onSelectVariant={handleSelectVariant}
                onDecrementQty={() => setQuantity((q) => Math.max(1, q - 1))}
                onIncrementQty={() =>
                  setQuantity((q) => Math.min(displayStock, q + 1))
                }
                onAddToCart={handleAddToCart}
                onToggleWishlist={handleToggleWishlist}
              />
            </div>

            <ProductReviewsSection
              rating={product.rating}
              reviews={reviews}
              reviewTotal={reviewTotal}
            />

            <RelatedProductsSection
              related={related}
              categoryId={product.category?.id}
            />
          </div>
        )}
      </main>

      {!loading && product && (
        <ProductMobileBuyBar
          label={selectedVariant ? selectedVariant.name : product.name}
          totalPrice={displayPrice * quantity}
          disabled={submitting !== null || displayStock <= 0}
          addedFeedback={addedFeedback}
          onAddToCart={handleAddToCart}
        />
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
            <ProductDetailSkeleton />
          </div>
        </div>
      }
    >
      <ProductDetailContent />
    </Suspense>
  );
}
