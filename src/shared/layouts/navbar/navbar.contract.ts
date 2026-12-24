export interface NavUser {
  id: string;
  username: string;
  fullname: string;
  avatarUrl?: string | null;
  role?: string;
}

export interface MiniCartItem {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
  name: string;
  slug: string;
  variantName: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
}
