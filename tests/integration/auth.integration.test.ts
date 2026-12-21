import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertUserWhatsAppVerified,
  authenticateUser,
  changeUserPassword,
  markUserWhatsAppVerified,
  registerUser,
} from "@/src/modules/auth";
import { AppError } from "@/src/shared/lib/response";
import {
  cleanupTestUsers,
  isDatabaseReachable,
  uniqueTestPhone,
  uniqueTestTag,
} from "./helpers";

const dbAvailable = await isDatabaseReachable();

describe.skipIf(!dbAvailable)("Auth Module (Integration)", () => {
  const createdUserIds: string[] = [];
  const tag = uniqueTestTag("auth");
  const phone = uniqueTestPhone();
  const initialPassword = "TestPassword123";
  const nextPassword = "NewPassword456";

  let userId = "";

  beforeAll(async () => {
    const created = await registerUser({
      fullname: "Integration Auth User",
      username: tag,
      email: `${tag}@example.test`,
      whatsappNumber: phone,
      password: initialPassword,
    });
    userId = created.id;
    createdUserIds.push(created.id);
  });

  afterAll(async () => {
    await cleanupTestUsers(createdUserIds);
  });

  test("authenticateUser succeeds with username, email, and WhatsApp number", async () => {
    const byUsername = await authenticateUser(tag, initialPassword);
    expect(byUsername.id).toBe(userId);

    const byEmail = await authenticateUser(
      `${tag}@example.test`.toUpperCase(),
      initialPassword
    );
    expect(byEmail.id).toBe(userId);

    const byPhone = await authenticateUser(phone, initialPassword);
    expect(byPhone.id).toBe(userId);
  });

  test("authenticateUser rejects wrong password with 401 AppError", async () => {
    await expect(authenticateUser(tag, "WrongPass999")).rejects.toThrow(
      AppError
    );
  });

  test("assertUserWhatsAppVerified blocks before verification and passes after", async () => {
    await expect(assertUserWhatsAppVerified(userId)).rejects.toThrow(
      "Verifikasi nomor WhatsApp"
    );

    const verified = await markUserWhatsAppVerified(userId, phone);
    expect(verified.whatsappVerified).toBe(true);

    await expect(assertUserWhatsAppVerified(userId)).resolves.toBeUndefined();
  });

  test("changeUserPassword rejects wrong current password and updates hash", async () => {
    await expect(
      changeUserPassword(userId, {
        currentPassword: "WrongCurrent1",
        newPassword: nextPassword,
      })
    ).rejects.toThrow("Password saat ini tidak sesuai");

    const res = await changeUserPassword(userId, {
      currentPassword: initialPassword,
      newPassword: nextPassword,
    });
    expect(res.changed).toBe(true);

    await expect(authenticateUser(tag, initialPassword)).rejects.toThrow(
      AppError
    );
    const authed = await authenticateUser(tag, nextPassword);
    expect(authed.id).toBe(userId);
  });
});
