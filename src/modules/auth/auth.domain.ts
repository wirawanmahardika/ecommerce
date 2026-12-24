export function generateSecureToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return new Bun.CryptoHasher("sha256").update(token).digest("hex");
}

/**
 * Hash dummy untuk menyamakan waktu respons login saat akun tidak ditemukan,
 * sehingga penyerang tidak bisa menebak username/email terdaftar via timing.
 */
let dummyPasswordHashPromise: Promise<string> | undefined;
function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHashPromise ??= Bun.password.hash(generateSecureToken());
  return dummyPasswordHashPromise;
}

export async function verifyPasswordConstantTime(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash) {
    await Bun.password.verify(password, await getDummyPasswordHash());
    return false;
  }
  return Bun.password.verify(password, storedHash);
}
