import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  markUserWhatsAppVerified,
  registerUser,
  type SessionUser,
} from "@/src/modules/auth";
import { createProduct, getProductById } from "@/src/modules/catalog";
import {
  createOrder,
  getOrderDetailForActor,
  updateOrderStatus,
} from "@/src/modules/orders";
import { createVoucher, listVouchers } from "@/src/modules/vouchers";
import {
  cleanupTestBrandByName,
  cleanupTestCategoryByName,
  cleanupTestOrders,
  cleanupTestProducts,
  cleanupTestUsers,
  cleanupTestVouchers,
  isDatabaseReachable,
  uniqueTestPhone,
  uniqueTestTag,
} from "./helpers";

const dbAvailable = await isDatabaseReachable();

describe.skipIf(!dbAvailable)(
  "Order, Stock, Voucher & IDOR Lifecycle (Integration)",
  () => {
    const tag = uniqueTestTag("ord");
    const brandName = `TestBrand ${tag}`;
    const categoryName = `TestCat ${tag}`;
    const voucherCode = `VCH_${tag.slice(-8).toUpperCase()}`;

    const createdUserIds: string[] = [];
    const createdProductIds: number[] = [];
    const createdVoucherIds: number[] = [];
    const createdOrderIds: number[] = [];

    let buyerA: SessionUser;
    let buyerB: SessionUser;
    let adminActor: SessionUser;
    let productId = 0;
    let variantId = 0;
    let voucherId = 0;

    beforeAll(async () => {
      const phoneA = uniqueTestPhone();
      const phoneB = uniqueTestPhone();

      const userA = await registerUser({
        fullname: "Buyer A Integration",
        username: `${tag}_a`,
        email: `${tag}_a@example.test`,
        whatsappNumber: phoneA,
        password: "TestPassword123",
      });
      createdUserIds.push(userA.id);
      buyerA = { id: userA.id, username: userA.username, role: "user" };

      const userB = await registerUser({
        fullname: "Buyer B Integration",
        username: `${tag}_b`,
        email: `${tag}_b@example.test`,
        whatsappNumber: phoneB,
        password: "TestPassword123",
      });
      createdUserIds.push(userB.id);
      await markUserWhatsAppVerified(userB.id, phoneB);
      buyerB = { id: userB.id, username: userB.username, role: "user" };

      adminActor = {
        id: "00000000-0000-0000-0000-000000000000",
        username: "test_admin",
        role: "admin",
      };

      const product = await createProduct({
        name: `Test Product ${tag}`,
        description: "Produk uji integrasi stok & order",
        brandName,
        categoryName,
        price: 100000,
        stock: 5,
        weightGrams: 500,
        isActive: true,
        isFeatured: false,
        variants: [
          {
            sku: `SKU-${tag}-M`,
            name: "Hitam / M",
            attributes: { warna: "Hitam", ukuran: "M" },
            price: 100000,
            stock: 5,
            weightGrams: 500,
          },
        ],
      });
      productId = product.id;
      createdProductIds.push(product.id);

      const hydrated = await getProductById(productId);
      variantId = hydrated!.variants[0]!.id;

      const voucher = await createVoucher({
        code: voucherCode,
        description: "Voucher test 20%",
        discountType: "percentage",
        discountValue: 20,
        minOrderAmount: 100000,
        maxDiscountAmount: 50000,
        usageLimit: 2,
        perUserLimit: 1,
        isActive: true,
      });
      voucherId = voucher.id;
      createdVoucherIds.push(voucher.id);
    });

    afterAll(async () => {
      await cleanupTestOrders(createdOrderIds);
      await cleanupTestVouchers(createdVoucherIds);
      await cleanupTestProducts(createdProductIds);
      await cleanupTestBrandByName(brandName);
      await cleanupTestCategoryByName(categoryName);
      await cleanupTestUsers(createdUserIds);
    });

    test("blocks checkout when user WhatsApp is not verified", async () => {
      await expect(
        createOrder(buyerA.id, {
          shippingAddress: "Jl. Merdeka No. 1, Jakarta Pusat",
          shippingProvince: "DKI Jakarta",
          shippingService: "reguler",
          paymentMethod: "transfer",
          items: [{ productId, variantId, quantity: 1 }],
        })
      ).rejects.toThrow("Verifikasi nomor WhatsApp");

      // Verifikasi WA Buyer A untuk pengujian selanjutnya
      await markUserWhatsAppVerified(buyerA.id, uniqueTestPhone());
    });

    test("rejects overselling beyond available variant stock", async () => {
      await expect(
        createOrder(buyerA.id, {
          shippingAddress: "Jl. Merdeka No. 1, Jakarta Pusat",
          shippingProvince: "DKI Jakarta",
          shippingService: "reguler",
          paymentMethod: "transfer",
          items: [{ productId, variantId, quantity: 99 }],
        })
      ).rejects.toThrow();

      const prod = await getProductById(productId);
      expect(prod?.stock).toBe(5);
      expect(prod?.variants[0]?.stock).toBe(5);
    });

    test("creates order atomically, decrements stock, claims voucher, enforces IDOR & payment guard, and restores on cancel", async () => {
      // 1. Create transfer order with voucher (2 * 100.000 = 200.000, diskon 20% = 40.000)
      const order = await createOrder(buyerA.id, {
        shippingAddress: "Jl. Merdeka No. 1, Jakarta Pusat",
        shippingProvince: "DKI Jakarta",
        shippingService: "reguler",
        paymentMethod: "transfer",
        voucherCode,
        items: [{ productId, variantId, quantity: 2 }],
      });
      createdOrderIds.push(order.id);

      expect(order.subtotal).toBe(200000);
      expect(order.discountAmount).toBe(40000);
      expect(order.status).toBe("pending");
      expect(order.paymentStatus).toBe("unpaid");

      // Stok produk & varian harus berkurang dari 5 -> 3
      const afterOrderProd = await getProductById(productId);
      expect(afterOrderProd?.stock).toBe(3);
      expect(afterOrderProd?.variants[0]?.stock).toBe(3);

      // 2. Per-user voucher limit: Buyer A tidak boleh pakai voucher yang sama lagi
      await expect(
        createOrder(buyerA.id, {
          shippingAddress: "Jl. Merdeka No. 1, Jakarta Pusat",
          shippingProvince: "DKI Jakarta",
          shippingService: "reguler",
          paymentMethod: "transfer",
          voucherCode,
          items: [{ productId, variantId, quantity: 1 }],
        })
      ).rejects.toThrow();

      // 3. IDOR protection: Buyer B tidak boleh melihat atau membatalkan pesanan Buyer A
      await expect(
        getOrderDetailForActor(order.id, buyerB)
      ).rejects.toThrow();
      await expect(
        updateOrderStatus({
          orderId: order.id,
          nextStatus: "cancelled",
          actor: buyerB,
        })
      ).rejects.toThrow();

      // 4. Payment guard: Admin tidak boleh memproses transfer order sebelum lunas
      await expect(
        updateOrderStatus({
          orderId: order.id,
          nextStatus: "processing",
          actor: adminActor,
        })
      ).rejects.toThrow();

      // 5. Buyer A membatalkan pesanan pending unpaid -> stok & kuota voucher kembali
      const cancelled = await updateOrderStatus({
        orderId: order.id,
        nextStatus: "cancelled",
        actor: buyerA,
      });
      expect(cancelled.status).toBe("cancelled");

      const afterCancelProd = await getProductById(productId);
      expect(afterCancelProd?.stock).toBe(5);
      expect(afterCancelProd?.variants[0]?.stock).toBe(5);

      const { items: vouchers } = await listVouchers({
        page: 1,
        limit: 50,
        offset: 0,
      });
      const targetVoucher = vouchers.find((v) => v.id === voucherId);
      expect(targetVoucher?.usedCount).toBe(0);
    });
  }
);
