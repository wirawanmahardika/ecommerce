export type ShippingZoneId =
  | "jawa_bali"
  | "sumatera"
  | "kalimantan"
  | "sulawesi_nusa"
  | "maluku_papua";

export type ShippingServiceId = "hemat" | "reguler" | "express";

export interface ShippingConfig {
  freeShippingMinSubtotal: number;
  zoneRates: Record<ShippingZoneId, number>;
}

export interface ShippingOptionQuote {
  serviceId: ShippingServiceId;
  serviceName: string;
  courierLabel: string;
  etaLabel: string;
  zoneId: ShippingZoneId;
  zoneLabel: string;
  totalWeightGrams: number;
  chargeableKg: number;
  baseFee: number;
  fee: number;
  isFreeShipping: boolean;
}

export const SHIPPING_ZONE_LABELS: Record<ShippingZoneId, string> = {
  jawa_bali: "Jawa & Bali",
  sumatera: "Sumatera",
  kalimantan: "Kalimantan",
  sulawesi_nusa: "Sulawesi & Nusa Tenggara",
  maluku_papua: "Maluku & Papua",
};

export const DEFAULT_SHIPPING_CONFIG: ShippingConfig = {
  freeShippingMinSubtotal: 0,
  zoneRates: {
    jawa_bali: 12000,
    sumatera: 18000,
    kalimantan: 21000,
    sulawesi_nusa: 24000,
    maluku_papua: 34000,
  },
};

const PROVINCE_TO_ZONE: Record<string, ShippingZoneId> = {
  // Jawa & Bali
  "dki jakarta": "jawa_bali",
  banten: "jawa_bali",
  "jawa barat": "jawa_bali",
  "jawa tengah": "jawa_bali",
  "di yogyakarta": "jawa_bali",
  "jawa timur": "jawa_bali",
  bali: "jawa_bali",

  // Sumatera
  aceh: "sumatera",
  "sumatera utara": "sumatera",
  "sumatera barat": "sumatera",
  riau: "sumatera",
  "kepulauan riau": "sumatera",
  jambi: "sumatera",
  "sumatera selatan": "sumatera",
  "kepulauan bangka belitung": "sumatera",
  bengkulu: "sumatera",
  lampung: "sumatera",

  // Kalimantan
  "kalimantan barat": "kalimantan",
  "kalimantan tengah": "kalimantan",
  "kalimantan selatan": "kalimantan",
  "kalimantan timur": "kalimantan",
  "kalimantan utara": "kalimantan",

  // Sulawesi & Nusa Tenggara
  "nusa tenggara barat": "sulawesi_nusa",
  "nusa tenggara timur": "sulawesi_nusa",
  "sulawesi utara": "sulawesi_nusa",
  gorontalo: "sulawesi_nusa",
  "sulawesi tengah": "sulawesi_nusa",
  "sulawesi barat": "sulawesi_nusa",
  "sulawesi selatan": "sulawesi_nusa",
  "sulawesi tenggara": "sulawesi_nusa",

  // Maluku & Papua
  maluku: "maluku_papua",
  "maluku utara": "maluku_papua",
  papua: "maluku_papua",
  "papua barat": "maluku_papua",
  "papua selatan": "maluku_papua",
  "papua tengah": "maluku_papua",
  "papua pegunungan": "maluku_papua",
  "papua barat daya": "maluku_papua",
};

interface ServiceSpec {
  id: ShippingServiceId;
  name: string;
  courierLabel: string;
  multiplier: number;
  eligibleForFreeShipping: boolean;
  etaByZone: Record<ShippingZoneId, string>;
}

const SHIPPING_SERVICES: readonly ServiceSpec[] = [
  {
    id: "hemat",
    name: "Hemat",
    courierLabel: "SiCepat HALU / J&T Economy",
    multiplier: 0.8,
    eligibleForFreeShipping: true,
    etaByZone: {
      jawa_bali: "3–5 hari",
      sumatera: "5–7 hari",
      kalimantan: "5–8 hari",
      sulawesi_nusa: "6–9 hari",
      maluku_papua: "8–12 hari",
    },
  },
  {
    id: "reguler",
    name: "Reguler",
    courierLabel: "JNE REG / J&T Express",
    multiplier: 1.0,
    eligibleForFreeShipping: true,
    etaByZone: {
      jawa_bali: "2–3 hari",
      sumatera: "3–5 hari",
      kalimantan: "3–5 hari",
      sulawesi_nusa: "4–6 hari",
      maluku_papua: "5–8 hari",
    },
  },
  {
    id: "express",
    name: "Express",
    courierLabel: "JNE YES / SiCepat BEST",
    multiplier: 1.6,
    eligibleForFreeShipping: false,
    etaByZone: {
      jawa_bali: "1–2 hari",
      sumatera: "2–3 hari",
      kalimantan: "2–3 hari",
      sulawesi_nusa: "2–4 hari",
      maluku_papua: "3–5 hari",
    },
  },
];

export function resolveShippingZone(province?: string | null): ShippingZoneId {
  if (!province) return "jawa_bali";
  const normalized = province.trim().toLowerCase();
  return PROVINCE_TO_ZONE[normalized] ?? "jawa_bali";
}

export function normalizeShippingConfig(
  raw?: Partial<ShippingConfig> | null,
  fallbackBaseRate?: number
): ShippingConfig {
  const defaultRates = { ...DEFAULT_SHIPPING_CONFIG.zoneRates };
  if (
    fallbackBaseRate !== undefined &&
    fallbackBaseRate >= 0 &&
    !raw?.zoneRates
  ) {
    defaultRates.jawa_bali = fallbackBaseRate;
  }

  return {
    freeShippingMinSubtotal: Math.max(
      0,
      Math.round(
        raw?.freeShippingMinSubtotal ??
          DEFAULT_SHIPPING_CONFIG.freeShippingMinSubtotal
      )
    ),
    zoneRates: {
      jawa_bali: Math.max(
        0,
        Math.round(raw?.zoneRates?.jawa_bali ?? defaultRates.jawa_bali)
      ),
      sumatera: Math.max(
        0,
        Math.round(raw?.zoneRates?.sumatera ?? defaultRates.sumatera)
      ),
      kalimantan: Math.max(
        0,
        Math.round(raw?.zoneRates?.kalimantan ?? defaultRates.kalimantan)
      ),
      sulawesi_nusa: Math.max(
        0,
        Math.round(
          raw?.zoneRates?.sulawesi_nusa ?? defaultRates.sulawesi_nusa
        )
      ),
      maluku_papua: Math.max(
        0,
        Math.round(raw?.zoneRates?.maluku_papua ?? defaultRates.maluku_papua)
      ),
    },
  };
}

export function calculateShippingOptions(params: {
  province?: string | null;
  totalWeightGrams: number;
  subtotal: number;
  config?: Partial<ShippingConfig> | null;
  fallbackBaseRate?: number;
}): ShippingOptionQuote[] {
  const zoneId = resolveShippingZone(params.province);
  const zoneLabel = SHIPPING_ZONE_LABELS[zoneId];
  const cfg = normalizeShippingConfig(params.config, params.fallbackBaseRate);
  const safeWeightGrams = Math.max(100, Math.round(params.totalWeightGrams));
  const chargeableKg = Math.max(1, Math.ceil(safeWeightGrams / 1000));
  const ratePerKg = cfg.zoneRates[zoneId];

  const qualifiesFreeShipping =
    cfg.freeShippingMinSubtotal > 0 &&
    params.subtotal >= cfg.freeShippingMinSubtotal;

  return SHIPPING_SERVICES.map((svc) => {
    const rawFee = ratePerKg * chargeableKg * svc.multiplier;
    // Round to nearest Rp 500 for clean Rupiah pricing
    const baseFee = Math.round(rawFee / 500) * 500;
    const isFreeShipping = qualifiesFreeShipping && svc.eligibleForFreeShipping;
    return {
      serviceId: svc.id,
      serviceName: svc.name,
      courierLabel: svc.courierLabel,
      etaLabel: svc.etaByZone[zoneId],
      zoneId,
      zoneLabel,
      totalWeightGrams: safeWeightGrams,
      chargeableKg,
      baseFee,
      fee: isFreeShipping ? 0 : baseFee,
      isFreeShipping,
    };
  });
}

export function calculateShippingQuote(params: {
  province?: string | null;
  totalWeightGrams: number;
  subtotal: number;
  serviceId?: ShippingServiceId | null;
  config?: Partial<ShippingConfig> | null;
  fallbackBaseRate?: number;
}): ShippingOptionQuote {
  const options = calculateShippingOptions(params);
  const target = params.serviceId ?? "reguler";
  return options.find((o) => o.serviceId === target) ?? options[1];
}

export function formatWeight(grams: number): string {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${kg.toLocaleString("id-ID", { maximumFractionDigits: 2 })} kg`;
  }
  return `${grams} g`;
}
