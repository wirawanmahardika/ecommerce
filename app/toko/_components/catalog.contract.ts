export interface FilterOption {
  id: number;
  name: string;
}

export const PRICE_PRESETS = [
  { label: "< Rp 150rb", min: "", max: "150000" },
  { label: "Rp 150rb – 350rb", min: "150000", max: "350000" },
  { label: "Rp 350rb – 750rb", min: "350000", max: "750000" },
  { label: "> Rp 750rb", min: "750000", max: "" },
];
