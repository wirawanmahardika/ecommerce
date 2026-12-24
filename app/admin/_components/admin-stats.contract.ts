export interface StatsData {
  customers: number;
  products: number;
  categories: number;
  brands: number;
  orders: number;
  grossRevenue?: number;
  refundedTotal?: number;
  refundedCount?: number;
  pendingReturnsCount?: number;
  revenue: number;
  avgOrderValue: number;
  pendingOrders: number;
  lowStockCount: number;
  ordersByStatus: Array<{ status: string; count: number }>;
  revenueByDay: Array<{ date: string; revenue: number; orders: number }>;
  lowStockProducts: Array<{
    id: number;
    name: string;
    stock: number;
    price: number;
    imageUrl: string | null;
  }>;
  recentOrders: Array<{
    id: number;
    status: string;
    totalAmount: number;
    createdAt: string;
    user?: { username: string; fullname: string } | null;
    items: Array<{ id: number }>;
  }>;
}

export const STATUS_BAR_FILL: Record<string, string> = {
  pending: "bg-warning",
  processing: "bg-info",
  shipped: "bg-primary",
  delivered: "bg-accent",
  completed: "bg-success",
  cancelled: "bg-error",
};
