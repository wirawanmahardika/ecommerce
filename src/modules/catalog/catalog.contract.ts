export interface ProductListFilters {
  q?: string | null;
  categoryIds?: number[];
  brandIds?: number[];
  minPrice?: number | null;
  maxPrice?: number | null;
  featured?: boolean;
  inStock?: boolean;
  includeInactive?: boolean;
  isActive?: boolean;
  sort?: string | null;
}

export interface ProductImageInput {
  url: string;
  alt?: string | null;
  sortOrder?: number;
  isPrimary?: boolean;
}

export interface ProductVariantInput {
  id?: number;
  sku: string;
  name: string;
  attributes?: Record<string, string>;
  price: number;
  stock: number;
  weightGrams?: number | null;
  imageUrl?: string | null;
}

export interface CreateProductInput {
  name: string;
  description?: string | null;
  brandId?: number;
  brandName?: string;
  categoryId?: number;
  categoryName?: string;
  price: number;
  stock: number;
  weightGrams?: number;
  imageUrl?: string | null;
  isFeatured?: boolean;
  isActive?: boolean;
  images?: ProductImageInput[];
  variants?: ProductVariantInput[];
}

export type UpdateProductInput = Partial<CreateProductInput>;

export interface ReservedOrderItem {
  productId: number;
  variantId: number | null;
  productName: string;
  productImageUrl: string | null;
  variantName: string | null;
  variantSku: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}
