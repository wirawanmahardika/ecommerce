import {
  WEST_INDONESIA_REGIONS,
  type ProvinceOption,
} from "./regions.west.config";
import { EAST_INDONESIA_REGIONS } from "./regions.east.config";

export type { ProvinceOption };

export const INDONESIA_REGIONS: readonly ProvinceOption[] = [
  ...WEST_INDONESIA_REGIONS,
  ...EAST_INDONESIA_REGIONS,
];

export const INDONESIA_PROVINCES: readonly string[] = INDONESIA_REGIONS.map(
  (r) => r.name
);

export function getCitiesByProvince(province: string): readonly string[] {
  const found = INDONESIA_REGIONS.find((r) => r.name === province);
  return found ? found.cities : [];
}

export function formatAddressDisplay(addr: {
  addressLine: string;
  district?: string | null;
  city: string;
  province?: string | null;
  postalCode: string;
}): string {
  const parts = [
    addr.addressLine,
    addr.district ? `Kec. ${addr.district}` : null,
    addr.city,
    addr.province || null,
  ].filter(Boolean);

  return `${parts.join(", ")} ${addr.postalCode}`.trim();
}
