export interface ProductRow {
  id: number;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  weightGrams?: number;
  imageUrl: string | null;
  isFeatured: boolean;
  isActive: boolean;
  brandId: number;
  categoryId: number;
  brandName: string | null;
  categoryName: string | null;
}

export interface ProductImageForm {
  url: string;
  alt: string;
  isPrimary: boolean;
}

export interface ProductVariantForm {
  id?: number;
  sku: string;
  name: string;
  price: string;
  stock: string;
  weightGrams: string;
}

export interface Option {
  id: number;
  name: string;
}
