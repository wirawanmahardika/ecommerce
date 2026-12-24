import type { orderReturns, orders } from "./schema";

export type OrderStatus = (typeof orders.$inferSelect)["status"];
export type PaymentMethod = (typeof orders.$inferSelect)["paymentMethod"];
export type PaymentStatus = (typeof orders.$inferSelect)["paymentStatus"];
export type OrderReturnStatus = (typeof orderReturns.$inferSelect)["status"];
export type OrderReturnType = (typeof orderReturns.$inferSelect)["type"];
