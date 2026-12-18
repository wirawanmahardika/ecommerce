export interface ProvinceOption {
  name: string;
  cities: readonly string[];
}

export const INDONESIA_REGIONS: readonly ProvinceOption[] = [
  {
    name: "Aceh",
    cities: [
      "Kota Banda Aceh",
      "Kota Langsa",
      "Kota Lhokseumawe",
      "Kota Sabang",
      "Kota Subulussalam",
      "Kab. Aceh Besar",
      "Kab. Aceh Utara",
      "Kab. Bireuen",
      "Kab. Pidie",
    ],
  },
  {
    name: "Sumatera Utara",
    cities: [
      "Kota Medan",
      "Kota Binjai",
      "Kota Pematangsiantar",
      "Kota Tebing Tinggi",
      "Kota Tanjungbalai",
      "Kota Padangsidimpuan",
      "Kab. Deli Serdang",
      "Kab. Langkat",
      "Kab. Karo",
      "Kab. Asahan",
      "Kab. Simalungun",
    ],
  },
  {
    name: "Sumatera Barat",
    cities: [
      "Kota Padang",
      "Kota Bukittinggi",
      "Kota Payakumbuh",
      "Kota Pariaman",
      "Kota Solok",
      "Kota Padang Panjang",
      "Kab. Agam",
      "Kab. Padang Pariaman",
      "Kab. Tanah Datar",
    ],
  },
  {
    name: "Riau",
    cities: [
      "Kota Pekanbaru",
      "Kota Dumai",
      "Kab. Kampar",
      "Kab. Bengkalis",
      "Kab. Siak",
      "Kab. Pelalawan",
      "Kab. Rokan Hilir",
      "Kab. Indragiri Hilir",
    ],
  },
  {
    name: "Kepulauan Riau",
    cities: [
      "Kota Batam",
      "Kota Tanjungpinang",
      "Kab. Bintan",
      "Kab. Karimun",
      "Kab. Natuna",
    ],
  },
  {
    name: "Jambi",
    cities: [
      "Kota Jambi",
      "Kota Sungai Penuh",
      "Kab. Muaro Jambi",
      "Kab. Batanghari",
      "Kab. Bungo",
      "Kab. Sarolangun",
    ],
  },
  {
    name: "Sumatera Selatan",
    cities: [
      "Kota Palembang",
      "Kota Lubuklinggau",
      "Kota Prabumulih",
      "Kota Pagar Alam",
      "Kab. Banyuasin",
      "Kab. Ogan Ilir",
      "Kab. Muara Enim",
      "Kab. Musi Banyuasin",
    ],
  },
  {
    name: "Kepulauan Bangka Belitung",
    cities: [
      "Kota Pangkalpinang",
      "Kab. Bangka",
      "Kab. Bangka Tengah",
      "Kab. Belitung",
      "Kab. Belitung Timur",
    ],
  },
  {
    name: "Bengkulu",
    cities: [
      "Kota Bengkulu",
      "Kab. Rejang Lebong",
      "Kab. Bengkulu Utara",
      "Kab. Kepahiang",
    ],
  },
  {
    name: "Lampung",
    cities: [
      "Kota Bandar Lampung",
      "Kota Metro",
      "Kab. Lampung Selatan",
      "Kab. Lampung Tengah",
      "Kab. Lampung Utara",
      "Kab. Pesawaran",
      "Kab. Pringsewu",
    ],
  },
  {
    name: "DKI Jakarta",
    cities: [
      "Jakarta Pusat",
      "Jakarta Utara",
      "Jakarta Barat",
      "Jakarta Selatan",
      "Jakarta Timur",
      "Kab. Kepulauan Seribu",
    ],
  },
  {
    name: "Banten",
    cities: [
      "Kota Tangerang",
      "Kota Tangerang Selatan",
      "Kota Serang",
      "Kota Cilegon",
      "Kab. Tangerang",
      "Kab. Serang",
      "Kab. Lebak",
      "Kab. Pandeglang",
    ],
  },
  {
    name: "Jawa Barat",
    cities: [
      "Kota Bandung",
      "Kota Bekasi",
      "Kota Bogor",
      "Kota Depok",
      "Kota Cimahi",
      "Kota Cirebon",
      "Kota Sukabumi",
      "Kota Tasikmalaya",
      "Kota Banjar",
      "Kab. Bandung",
      "Kab. Bandung Barat",
      "Kab. Bekasi",
      "Kab. Bogor",
      "Kab. Karawang",
      "Kab. Purwakarta",
      "Kab. Garut",
      "Kab. Cirebon",
      "Kab. Sumedang",
      "Kab. Subang",
      "Kab. Cianjur",
      "Kab. Indramayu",
      "Kab. Majalengka",
      "Kab. Kuningan",
      "Kab. Sukabumi",
      "Kab. Tasikmalaya",
      "Kab. Ciamis",
      "Kab. Pangandaran",
    ],
  },
  {
    name: "Jawa Tengah",
    cities: [
      "Kota Semarang",
      "Kota Surakarta",
      "Kota Magelang",
      "Kota Pekalongan",
      "Kota Salatiga",
      "Kota Tegal",
      "Kab. Banyumas",
      "Kab. Cilacap",
      "Kab. Klaten",
      "Kab. Kudus",
      "Kab. Magelang",
      "Kab. Pati",
      "Kab. Pekalongan",
      "Kab. Pemalang",
      "Kab. Semarang",
      "Kab. Sragen",
      "Kab. Sukoharjo",
      "Kab. Tegal",
      "Kab. Boyolali",
      "Kab. Brebes",
      "Kab. Demak",
      "Kab. Jepara",
      "Kab. Karanganyar",
      "Kab. Kebumen",
      "Kab. Kendal",
      "Kab. Purbalingga",
      "Kab. Purworejo",
      "Kab. Wonogiri",
      "Kab. Wonosobo",
    ],
  },
  {
    name: "DI Yogyakarta",
    cities: [
      "Kota Yogyakarta",
      "Kab. Sleman",
      "Kab. Bantul",
      "Kab. Kulon Progo",
      "Kab. Gunungkidul",
    ],
  },
  {
    name: "Jawa Timur",
    cities: [
      "Kota Surabaya",
      "Kota Malang",
      "Kota Batu",
      "Kota Blitar",
      "Kota Kediri",
      "Kota Madiun",
      "Kota Mojokerto",
      "Kota Pasuruan",
      "Kota Probolinggo",
      "Kab. Sidoarjo",
      "Kab. Gresik",
      "Kab. Malang",
      "Kab. Banyuwangi",
      "Kab. Jember",
      "Kab. Jombang",
      "Kab. Kediri",
      "Kab. Lamongan",
      "Kab. Mojokerto",
      "Kab. Pasuruan",
      "Kab. Tulungagung",
      "Kab. Bojonegoro",
      "Kab. Tuban",
      "Kab. Blitar",
      "Kab. Lumajang",
      "Kab. Madiun",
      "Kab. Nganjuk",
      "Kab. Ngawi",
      "Kab. Ponorogo",
      "Kab. Bangkalan",
      "Kab. Pamekasan",
      "Kab. Sumenep",
    ],
  },
  {
    name: "Bali",
    cities: [
      "Kota Denpasar",
      "Kab. Badung",
      "Kab. Gianyar",
      "Kab. Tabanan",
      "Kab. Buleleng",
      "Kab. Karangasem",
      "Kab. Klungkung",
      "Kab. Bangli",
      "Kab. Jembrana",
    ],
  },
  {
    name: "Nusa Tenggara Barat",
    cities: [
      "Kota Mataram",
      "Kota Bima",
      "Kab. Lombok Barat",
      "Kab. Lombok Tengah",
      "Kab. Lombok Timur",
      "Kab. Lombok Utara",
      "Kab. Sumbawa",
      "Kab. Dompu",
    ],
  },
  {
    name: "Nusa Tenggara Timur",
    cities: [
      "Kota Kupang",
      "Kab. Kupang",
      "Kab. Manggarai Barat",
      "Kab. Ende",
      "Kab. Sikka",
      "Kab. Sumba Timur",
      "Kab. Belu",
    ],
  },
  {
    name: "Kalimantan Barat",
    cities: [
      "Kota Pontianak",
      "Kota Singkawang",
      "Kab. Kubu Raya",
      "Kab. Sambas",
      "Kab. Ketapang",
      "Kab. Sintang",
      "Kab. Mempawah",
    ],
  },
  {
    name: "Kalimantan Tengah",
    cities: [
      "Kota Palangka Raya",
      "Kab. Kotawaringin Barat",
      "Kab. Kotawaringin Timur",
      "Kab. Kapuas",
      "Kab. Barito Utara",
    ],
  },
  {
    name: "Kalimantan Selatan",
    cities: [
      "Kota Banjarmasin",
      "Kota Banjarbaru",
      "Kab. Banjar",
      "Kab. Barito Kuala",
      "Kab. Tanah Laut",
      "Kab. Tanah Bumbu",
      "Kab. Tabalong",
    ],
  },
  {
    name: "Kalimantan Timur",
    cities: [
      "Kota Balikpapan",
      "Kota Samarinda",
      "Kota Bontang",
      "Kab. Kutai Kartanegara",
      "Kab. Kutai Timur",
      "Kab. Berau",
      "Kab. Paser",
      "Kab. Penajam Paser Utara",
    ],
  },
  {
    name: "Kalimantan Utara",
    cities: [
      "Kota Tarakan",
      "Kab. Bulungan",
      "Kab. Malinau",
      "Kab. Nunukan",
    ],
  },
  {
    name: "Sulawesi Utara",
    cities: [
      "Kota Manado",
      "Kota Bitung",
      "Kota Tomohon",
      "Kota Kotamobagu",
      "Kab. Minahasa",
      "Kab. Minahasa Utara",
      "Kab. Minahasa Selatan",
    ],
  },
  {
    name: "Gorontalo",
    cities: [
      "Kota Gorontalo",
      "Kab. Gorontalo",
      "Kab. Bone Bolango",
      "Kab. Pohuwato",
    ],
  },
  {
    name: "Sulawesi Tengah",
    cities: [
      "Kota Palu",
      "Kab. Donggala",
      "Kab. Sigi",
      "Kab. Poso",
      "Kab. Banggai",
      "Kab. Morowali",
    ],
  },
  {
    name: "Sulawesi Barat",
    cities: [
      "Kab. Mamuju",
      "Kab. Polewali Mandar",
      "Kab. Majene",
      "Kab. Mamuju Tengah",
    ],
  },
  {
    name: "Sulawesi Selatan",
    cities: [
      "Kota Makassar",
      "Kota Parepare",
      "Kota Palopo",
      "Kab. Gowa",
      "Kab. Maros",
      "Kab. Bone",
      "Kab. Bulukumba",
      "Kab. Takalar",
      "Kab. Pinrang",
      "Kab. Luwu Timur",
    ],
  },
  {
    name: "Sulawesi Tenggara",
    cities: [
      "Kota Kendari",
      "Kota Baubau",
      "Kab. Konawe",
      "Kab. Konawe Selatan",
      "Kab. Kolaka",
      "Kab. Muna",
    ],
  },
  {
    name: "Maluku",
    cities: [
      "Kota Ambon",
      "Kota Tual",
      "Kab. Maluku Tengah",
      "Kab. Seram Bagian Barat",
      "Kab. Buru",
    ],
  },
  {
    name: "Maluku Utara",
    cities: [
      "Kota Ternate",
      "Kota Tidore Kepulauan",
      "Kab. Halmahera Utara",
      "Kab. Halmahera Selatan",
      "Kab. Halmahera Tengah",
    ],
  },
  {
    name: "Papua",
    cities: [
      "Kota Jayapura",
      "Kab. Jayapura",
      "Kab. Biak Numfor",
      "Kab. Kepulauan Yapen",
    ],
  },
  {
    name: "Papua Barat",
    cities: ["Kab. Manokwari", "Kab. Fakfak", "Kab. Kaimana", "Kab. Teluk Bintuni"],
  },
  {
    name: "Papua Barat Daya",
    cities: ["Kota Sorong", "Kab. Sorong", "Kab. Raja Ampat", "Kab. Sorong Selatan"],
  },
  {
    name: "Papua Tengah",
    cities: ["Kab. Mimika", "Kab. Nabire", "Kab. Paniai"],
  },
  {
    name: "Papua Pegunungan",
    cities: ["Kab. Jayawijaya", "Kab. Yahukimo", "Kab. Lanny Jaya"],
  },
  {
    name: "Papua Selatan",
    cities: ["Kab. Merauke", "Kab. Boven Digoel", "Kab. Asmat"],
  },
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
