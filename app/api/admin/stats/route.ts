import { count, desc, eq, gte, lte, ne, sql, sum } from "drizzle-orm";
import { db, brands, categories, orders, products, users } from "@/src/db";
import { requireAdmin } from "@/src/lib/auth";
import { handleApiError, ok } from "@/src/lib/response";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setHours(0, 0, 0, 0);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [
      [userCount],
      [productCount],
      [categoryCount],
      [brandCount],
      [orderStats],
      [pendingStats],
      [lowStockCount],
      statusBreakdownRows,
      dailyRevenueRows,
      lowStockProducts,
      recentOrders,
    ] = await Promise.all([
      db.select({ total: count() }).from(users),
      db.select({ total: count() }).from(products),
      db.select({ total: count() }).from(categories),
      db.select({ total: count() }).from(brands),
      db
        .select({
          totalOrders: count(),
          totalRevenue: sum(orders.totalAmount),
        })
        .from(orders)
        .where(ne(orders.status, "cancelled")),
      db
        .select({ total: count() })
        .from(orders)
        .where(eq(orders.status, "pending")),
      db
        .select({ total: count() })
        .from(products)
        .where(lte(products.stock, 5)),
      db
        .select({
          status: orders.status,
          count: count(),
        })
        .from(orders)
        .groupBy(orders.status),
      db
        .select({
          date: sql<string>`to_char(${orders.createdAt}, 'YYYY-MM-DD')`,
          revenue: sum(orders.totalAmount),
          orders: count(),
        })
        .from(orders)
        .where(gte(orders.createdAt, sevenDaysAgo))
        .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`)
        .orderBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`),
      db
        .select({
          id: products.id,
          name: products.name,
          stock: products.stock,
          price: products.price,
          imageUrl: products.imageUrl,
        })
        .from(products)
        .where(lte(products.stock, 5))
        .orderBy(products.stock, desc(products.updatedAt))
        .limit(5),
      db.query.orders.findMany({
        limit: 6,
        orderBy: { createdAt: "desc" },
        with: {
          user: {
            columns: { username: true, fullname: true },
          },
          items: true,
        },
      }),
    ]);

    // Fill 7-day window so chart always has 7 continuous days
    const dailyMap = new Map(
      dailyRevenueRows.map((r) => [
        r.date,
        { revenue: Number(r.revenue ?? 0), orders: Number(r.orders ?? 0) },
      ])
    );
    const revenueByDay: Array<{ date: string; revenue: number; orders: number }> =
      [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(sevenDaysAgo.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const entry = dailyMap.get(iso);
      revenueByDay.push({
        date: iso,
        revenue: entry?.revenue ?? 0,
        orders: entry?.orders ?? 0,
      });
    }

    const totalOrders = Number(orderStats?.totalOrders ?? 0);
    const totalRevenue = Number(orderStats?.totalRevenue ?? 0);

    return ok({
      customers: Number(userCount?.total ?? 0),
      products: Number(productCount?.total ?? 0),
      categories: Number(categoryCount?.total ?? 0),
      brands: Number(brandCount?.total ?? 0),
      orders: totalOrders,
      revenue: totalRevenue,
      avgOrderValue: totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
      pendingOrders: Number(pendingStats?.total ?? 0),
      lowStockCount: Number(lowStockCount?.total ?? 0),
      ordersByStatus: statusBreakdownRows.map((r) => ({
        status: r.status,
        count: Number(r.count ?? 0),
      })),
      revenueByDay,
      lowStockProducts,
      recentOrders,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
