"use client";

import { Check, XCircle } from "lucide-react";
import { ORDER_STEPS } from "./profile.contract";

export function OrderStatusStepper({ status }: { status: string }) {
  if (status === "cancelled") {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-error/25 bg-error/8 px-4 py-2.5 text-xs font-semibold text-error">
        <XCircle className="h-4 w-4 shrink-0" />
        <span>
          Pesanan ini telah dibatalkan. Stok produk dan kuota voucher telah
          dikembalikan.
        </span>
      </div>
    );
  }

  const currentStepIdx = ORDER_STEPS.findIndex((s) => s.key === status);

  return (
    <div className="grid grid-cols-5 gap-1.5 rounded-2xl bg-base-200/55 p-3">
      {ORDER_STEPS.map((step, idx) => {
        const done = idx <= currentStepIdx;
        return (
          <div
            key={step.key}
            className="flex flex-col items-center gap-1.5 text-center"
          >
            <div className="flex w-full items-center">
              <div
                className={`h-1 flex-1 rounded-full ${
                  idx === 0
                    ? "bg-transparent"
                    : done
                      ? "bg-primary"
                      : "bg-base-300"
                }`}
              />
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold transition ${
                  done
                    ? "bg-primary text-primary-content shadow-2xs"
                    : "bg-base-300 text-base-content/45"
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </span>
              <div
                className={`h-1 flex-1 rounded-full ${
                  idx === ORDER_STEPS.length - 1
                    ? "bg-transparent"
                    : idx < currentStepIdx
                      ? "bg-primary"
                      : "bg-base-300"
                }`}
              />
            </div>
            <span
              className={`text-[11px] font-bold ${
                done ? "text-base-content" : "text-base-content/45"
              }`}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
