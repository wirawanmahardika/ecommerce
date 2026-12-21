import { describe, expect, test } from "bun:test";
import {
  calculateShippingOptions,
  calculateShippingQuote,
  DEFAULT_SHIPPING_CONFIG,
  formatWeight,
  normalizeShippingConfig,
  resolveShippingZone,
} from "@/src/shared/lib/shipping";

describe("shipping utilities", () => {
  test("resolveShippingZone maps Indonesian provinces to correct zones", () => {
    expect(resolveShippingZone("DKI Jakarta")).toBe("jawa_bali");
    expect(resolveShippingZone("  jawa timur  ")).toBe("jawa_bali");
    expect(resolveShippingZone("Bali")).toBe("jawa_bali");
    expect(resolveShippingZone("Sumatera Utara")).toBe("sumatera");
    expect(resolveShippingZone("Kalimantan Timur")).toBe("kalimantan");
    expect(resolveShippingZone("Sulawesi Selatan")).toBe("sulawesi_nusa");
    expect(resolveShippingZone("Nusa Tenggara Barat")).toBe("sulawesi_nusa");
    expect(resolveShippingZone("Papua Barat")).toBe("maluku_papua");
    expect(resolveShippingZone("Maluku")).toBe("maluku_papua");
    expect(resolveShippingZone(null)).toBe("jawa_bali");
    expect(resolveShippingZone("Unknown Province")).toBe("jawa_bali");
  });

  test("normalizeShippingConfig clamps negative values and applies fallback", () => {
    const cfg = normalizeShippingConfig(
      {
        freeShippingMinSubtotal: -5000,
        zoneRates: {
          jawa_bali: -100,
          sumatera: 20000,
          kalimantan: 22000,
          sulawesi_nusa: 25000,
          maluku_papua: 35000,
        },
      },
      15000
    );

    expect(cfg.freeShippingMinSubtotal).toBe(0);
    expect(cfg.zoneRates.jawa_bali).toBe(0);
    expect(cfg.zoneRates.sumatera).toBe(20000);

    const fallbackCfg = normalizeShippingConfig(null, 15000);
    expect(fallbackCfg.zoneRates.jawa_bali).toBe(15000);
    expect(fallbackCfg.zoneRates.sumatera).toBe(
      DEFAULT_SHIPPING_CONFIG.zoneRates.sumatera
    );
  });

  test("calculateShippingOptions rounds weight up to kg and prices to nearest Rp 500", () => {
    const options = calculateShippingOptions({
      province: "DKI Jakarta",
      totalWeightGrams: 1200, // 2 kg chargeable
      subtotal: 100000,
    });

    expect(options).toHaveLength(3);
    const hemat = options.find((o) => o.serviceId === "hemat")!;
    const reguler = options.find((o) => o.serviceId === "reguler")!;
    const express = options.find((o) => o.serviceId === "express")!;

    expect(reguler.chargeableKg).toBe(2);
    // 12000 * 2 * 1.0 = 24000
    expect(reguler.fee).toBe(24000);
    // 12000 * 2 * 0.8 = 19200 -> nearest 500 = 19000
    expect(hemat.fee).toBe(19000);
    // 12000 * 2 * 1.6 = 38400 -> nearest 500 = 38500
    expect(express.fee).toBe(38500);
  });

  test("free shipping applies to hemat and reguler only, never express", () => {
    const options = calculateShippingOptions({
      province: "Jawa Barat",
      totalWeightGrams: 500,
      subtotal: 300000,
      config: {
        freeShippingMinSubtotal: 250000,
        zoneRates: DEFAULT_SHIPPING_CONFIG.zoneRates,
      },
    });

    const hemat = options.find((o) => o.serviceId === "hemat")!;
    const reguler = options.find((o) => o.serviceId === "reguler")!;
    const express = options.find((o) => o.serviceId === "express")!;

    expect(hemat.isFreeShipping).toBe(true);
    expect(hemat.fee).toBe(0);
    expect(reguler.isFreeShipping).toBe(true);
    expect(reguler.fee).toBe(0);
    expect(express.isFreeShipping).toBe(false);
    expect(express.fee).toBeGreaterThan(0);
  });

  test("calculateShippingQuote defaults to reguler and respects selected service", () => {
    const defaultQuote = calculateShippingQuote({
      province: "Papua",
      totalWeightGrams: 500,
      subtotal: 50000,
    });
    expect(defaultQuote.serviceId).toBe("reguler");
    expect(defaultQuote.zoneId).toBe("maluku_papua");
    expect(defaultQuote.fee).toBe(34000);

    const expressQuote = calculateShippingQuote({
      province: "Papua",
      totalWeightGrams: 500,
      subtotal: 50000,
      serviceId: "express",
    });
    expect(expressQuote.serviceId).toBe("express");
    expect(expressQuote.fee).toBe(54500); // 34000 * 1.6 = 54400 -> 54500
  });

  test("formatWeight formats grams and kilograms nicely", () => {
    expect(formatWeight(450)).toBe("450 g");
    expect(formatWeight(1000)).toBe("1 kg");
    expect(formatWeight(1500)).toMatch(/1[.,]5 kg/);
  });
});
