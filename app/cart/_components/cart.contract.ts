export interface CartItemRow {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
  name: string;
  slug: string;
  variantName: string | null;
  variantSku: string | null;
  price: number;
  stock: number;
  weightGrams?: number;
  imageUrl: string | null;
}

export interface SavedAddress {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  province: string;
  city: string;
  district: string;
  postalCode: string;
  mapsUrl?: string | null;
  isDefault: boolean;
}

export interface AppliedVoucher {
  id: number;
  code: string;
  description: string | null;
  discountAmount: number;
}

export type PaymentMethod = "cod" | "transfer" | "qris";
