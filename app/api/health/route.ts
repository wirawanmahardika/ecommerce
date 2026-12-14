import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/src/shared/db";
import { getS3Client } from "@/src/shared/lib/s3";

interface CheckResult {
  status: "ok" | "error";
  latencyMs: number;
  error?: string;
}

const CHECK_TIMEOUT_MS = 3000;

async function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${label} timeout after ${CHECK_TIMEOUT_MS}ms`)),
          CHECK_TIMEOUT_MS
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function checkDatabase(): Promise<CheckResult> {
  const start = performance.now();
  try {
    await withTimeout(db.execute(sql`SELECT 1`), "Database check");
    return {
      status: "ok",
      latencyMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    return {
      status: "error",
      latencyMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : "Database connection failed",
    };
  }
}

async function checkStorage(): Promise<CheckResult> {
  const start = performance.now();
  try {
    const s3 = getS3Client();
    await withTimeout(s3.exists("__health_check__"), "Storage check");
    return {
      status: "ok",
      latencyMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    return {
      status: "error",
      latencyMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : "Storage connection failed",
    };
  }
}

export async function GET() {
  const [database, storage] = await Promise.all([
    checkDatabase(),
    checkStorage(),
  ]);

  const dbOk = database.status === "ok";
  const storageOk = storage.status === "ok";

  const overallStatus = !dbOk ? "error" : storageOk ? "ok" : "degraded";
  const httpStatus = dbOk ? 200 : 503;

  return NextResponse.json(
    {
      success: dbOk,
      message:
        overallStatus === "ok"
          ? "Service is healthy"
          : overallStatus === "degraded"
            ? "Service is degraded (storage unavailable)"
            : "Service is unhealthy",
      data: {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
        checks: {
          database,
          storage,
        },
      },
    },
    {
      status: httpStatus,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
