import { NextRequest } from "next/server";
import { requireAuth } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { walletTopupSchema } from "@/src/lib/validators";
import { topupWallet } from "@/src/services/wallet.service";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = walletTopupSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Nominal top up tidak valid",
        400
      );
    }

    const updated = await topupWallet(auth.user.id, parsed.data.amount);
    return ok(updated, "Top up saldo berhasil");
  } catch (err) {
    return handleApiError(err);
  }
}
