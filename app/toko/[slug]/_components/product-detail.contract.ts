export interface ProductImage {
  id: number;
  url: string;
  alt: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductVariant {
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

export interface ProductDetail {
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

export interface ProductReviewItem {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewerName: string;
  reviewerUsername: string;
}
