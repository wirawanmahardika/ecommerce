import { countUsers } from "@/src/modules/auth";
import { getCatalogAnalytics } from "@/src/modules/catalog";
import { getOrderAnalytics } from "@/src/modules/orders";

export async function getAdminDashboardStats() {
  const [customers, catalogStats, orderStats] = await Promise.all([
    countUsers(),
    getCatalogAnalytics(),
    getOrderAnalytics(),
  ]);

  return {
    customers,
    ...catalogStats,
    ...orderStats,
  };
}
