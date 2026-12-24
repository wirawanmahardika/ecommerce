import type * as BaileysModule from "@whiskeysockets/baileys";
import type {
  AuthenticationCreds,
  SignalDataTypeMap,
} from "@whiskeysockets/baileys";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/src/shared/db";
import { loadServerPackage } from "@/src/shared/lib/node-require";
import { whatsappAuthState } from "./schema";

function getBaileys(): typeof BaileysModule {
  return loadServerPackage<typeof BaileysModule>("@whiskeysockets/baileys");
}

export async function clearSavedAuthState(): Promise<void> {
  await db.delete(whatsappAuthState);
}

export async function hasSavedWhatsAppSession(): Promise<boolean> {
  const [row] = await db
    .select({ key: whatsappAuthState.key })
    .from(whatsappAuthState)
    .where(eq(whatsappAuthState.key, "creds"))
    .limit(1);
  return Boolean(row);
}

export async function createPostgresAuthState() {
  const { BufferJSON, initAuthCreds, proto } = getBaileys();

  const readKey = async (key: string): Promise<unknown | null> => {
    const [row] = await db
      .select({ value: whatsappAuthState.value })
      .from(whatsappAuthState)
      .where(eq(whatsappAuthState.key, key))
      .limit(1);
    if (!row) return null;
    try {
      return JSON.parse(row.value, BufferJSON.reviver);
    } catch {
      return null;
    }
  };

  const writeKey = async (key: string, value: unknown): Promise<void> => {
    const serialized = JSON.stringify(value, BufferJSON.replacer);
    await db
      .insert(whatsappAuthState)
      .values({
        key,
        value: serialized,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: whatsappAuthState.key,
        set: {
          value: serialized,
          updatedAt: new Date(),
        },
      });
  };

  const savedCreds = (await readKey("creds")) as AuthenticationCreds | null;
  const creds: AuthenticationCreds = savedCreds ?? initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(
          type: T,
          ids: string[]
        ): Promise<{ [id: string]: SignalDataTypeMap[T] }> => {
          const result: { [id: string]: SignalDataTypeMap[T] } = {};
          if (ids.length === 0) return result;

          const compositeKeys = ids.map((id) => `${type}:${id}`);
          const rows = await db
            .select({
              key: whatsappAuthState.key,
              value: whatsappAuthState.value,
            })
            .from(whatsappAuthState)
            .where(inArray(whatsappAuthState.key, compositeKeys));

          const rowMap = new Map(rows.map((r) => [r.key, r.value]));
          for (const id of ids) {
            const raw = rowMap.get(`${type}:${id}`);
            if (!raw) continue;
            try {
              let parsed = JSON.parse(raw, BufferJSON.reviver);
              if (type === "app-state-sync-key" && parsed) {
                parsed = proto.Message.AppStateSyncKeyData.fromObject(parsed);
              }
              result[id] = parsed as SignalDataTypeMap[T];
            } catch {
              // Abaikan entri korup agar tidak memutus koneksi
            }
          }
          return result;
        },
        set: async (data: {
          [category: string]: { [id: string]: unknown };
        }): Promise<void> => {
          const toDelete: string[] = [];
          const toUpsert: Array<{
            key: string;
            value: string;
            updatedAt: Date;
          }> = [];
          const now = new Date();

          for (const category of Object.keys(data)) {
            const entries = data[category];
            if (!entries) continue;
            for (const id of Object.keys(entries)) {
              const val = entries[id];
              const compositeKey = `${category}:${id}`;
              if (val == null) {
                toDelete.push(compositeKey);
              } else {
                toUpsert.push({
                  key: compositeKey,
                  value: JSON.stringify(val, BufferJSON.replacer),
                  updatedAt: now,
                });
              }
            }
          }

          if (toDelete.length > 0) {
            await db
              .delete(whatsappAuthState)
              .where(inArray(whatsappAuthState.key, toDelete));
          }

          for (const item of toUpsert) {
            await db
              .insert(whatsappAuthState)
              .values(item)
              .onConflictDoUpdate({
                target: whatsappAuthState.key,
                set: {
                  value: item.value,
                  updatedAt: item.updatedAt,
                },
              });
          }
        },
      },
    },
    saveCreds: async () => {
      await writeKey("creds", creds);
    },
  };
}
