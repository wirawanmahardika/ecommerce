import { db } from "./index";
import { admins, brands, categories, products, users } from "./schema";
import { slugify } from "../lib/utils";

async function seed() {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Seed database diblokir di lingkungan production untuk mencegah akun dengan kredensial default."
    );
  }

  console.log("Seeding database...");

  const adminRawPass = process.env.SEED_ADMIN_PASSWORD?.trim() || "wirawan123";
  const userRawPass = process.env.SEED_USER_PASSWORD?.trim() || "wirawan123";

  const adminPass = await Bun.password.hash(adminRawPass);
  const userPass = await Bun.password.hash(userRawPass);

  await db
    .insert(admins)
    .values({
      fullname: "Admin TokoSedia",
      username: "admin",
      email: "wirawan@gmail.com",
      password: adminPass,
    })
    .onConflictDoNothing();

  await db
    .insert(users)
    .values({
      fullname: "Wirawan Mahardika",
      username: "customer",
      email: "customer@gmail.com",
      password: userPass,
      emailValidated: true,
    })
    .onConflictDoNothing();

  const brandSeeds = [
    { name: "Nike", logoUrl: null },
    { name: "Adidas", logoUrl: null },
    { name: "Converse", logoUrl: null },
    { name: "Puma", logoUrl: null },
    { name: "Gucci", logoUrl: null },
  ];

  for (const b of brandSeeds) {
    await db
      .insert(brands)
      .values({ name: b.name, slug: slugify(b.name), logoUrl: b.logoUrl })
      .onConflictDoNothing();
  }

  const categorySeeds = [
    { name: "Sepatu", imageUrl: null },
    { name: "Baju", imageUrl: null },
    { name: "Celana", imageUrl: null },
    { name: "Aksesoris", imageUrl: null },
  ];

  for (const c of categorySeeds) {
    await db
      .insert(categories)
      .values({ name: c.name, slug: slugify(c.name), imageUrl: c.imageUrl })
      .onConflictDoNothing();
  }

  const allBrands = await db.select().from(brands);
  const allCategories = await db.select().from(categories);

  const brandMap = Object.fromEntries(allBrands.map((b) => [b.name, b.id]));
  const catMap = Object.fromEntries(allCategories.map((c) => [c.name, c.id]));

  const productSeeds = [
    {
      name: "Nike Air Max Classic",
      brand: "Nike",
      category: "Sepatu",
      price: 1450000,
      stock: 15,
      imageUrl: null,
      isFeatured: true,
      description:
        "Sepatu lari ikonik dengan bantalan udara yang nyaman untuk aktivitas harian.",
    },
    {
      name: "Adidas Ultraboost Runner",
      brand: "Adidas",
      category: "Sepatu",
      price: 1850000,
      stock: 12,
      imageUrl: null,
      isFeatured: true,
      description: "Desain responsif dengan sol empuk untuk performa maksimal.",
    },
    {
      name: "Converse Chuck Taylor High",
      brand: "Converse",
      category: "Sepatu",
      price: 890000,
      stock: 20,
      imageUrl: null,
      isFeatured: true,
      description: "Sneakers kanvas klasik yang cocok untuk segala gaya kasual.",
    },
    {
      name: "Puma Essential Tee",
      brand: "Puma",
      category: "Baju",
      price: 320000,
      stock: 30,
      imageUrl: null,
      isFeatured: true,
      description: "Kaos katun premium yang ringan dan breathable.",
    },
    {
      name: "Adidas Cargo Pants",
      brand: "Adidas",
      category: "Celana",
      price: 650000,
      stock: 18,
      imageUrl: null,
      isFeatured: false,
      description: "Celana kasual modern dengan potongan relaxed fit.",
    },
    {
      name: "Gucci Silver Chain",
      brand: "Gucci",
      category: "Aksesoris",
      price: 3200000,
      stock: 5,
      imageUrl: null,
      isFeatured: false,
      description: "Aksesoris kalung elegan dengan detail mewah.",
    },
    {
      name: "Gucci Leather Bracelet",
      brand: "Gucci",
      category: "Aksesoris",
      price: 2100000,
      stock: 8,
      imageUrl: null,
      isFeatured: false,
      description: "Gelang kulit premium dengan sentuhan modern.",
    },
  ];

  for (const p of productSeeds) {
    const brandId = brandMap[p.brand];
    const categoryId = catMap[p.category];
    if (!brandId || !categoryId) continue;

    await db
      .insert(products)
      .values({
        name: p.name,
        slug: slugify(p.name),
        description: p.description,
        brandId,
        categoryId,
        price: p.price,
        stock: p.stock,
        imageUrl: p.imageUrl,
        isFeatured: p.isFeatured,
      })
      .onConflictDoNothing();
  }

  console.log("Seeding completed!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
