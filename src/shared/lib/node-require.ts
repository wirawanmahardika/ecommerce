import { createRequire } from "node:module";
import path from "node:path";

/**
 * Memuat paket server langsung dari `node_modules` proyek saat runtime.
 * Menghindari bug resolver Bun + Turbopack yang me-rename paket eksternal
 * (seperti `sharp` dan `nodemailer`) menjadi `<pkg>-<hash>`.
 */
export function loadServerPackage<T>(packageName: string): T {
  const req = createRequire(path.join(process.cwd(), "package.json"));
  return req(packageName) as T;
}
