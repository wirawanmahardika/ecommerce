"use client";

const STATUS_META: Record<
  string,
  { label: string; badgeCls: string; dotCls: string }
> = {
  pending: {
    label: "Menunggu",
    badgeCls: "badge-warning",
    dotCls: "bg-warning",
  },
  processing: {
    label: "Diproses",
    badgeCls: "badge-info",
    dotCls: "bg-info",
  },
  shipped: {
    label: "Dikirim",
    badgeCls: "badge-primary",
    dotCls: "bg-primary",
  },
  delivered: {
    label: "Sampai",
    badgeCls: "badge-accent",
    dotCls: "bg-accent",
  },
  completed: {
    label: "Selesai",
    badgeCls: "badge-success",
    dotCls: "bg-success",
  },
  cancelled: {
    label: "Dibatalkan",
    badgeCls: "badge-error",
    dotCls: "bg-error",
  },
};

export default function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_META[status];
  if (!meta) {
    return (
      <span className="badge badge-soft badge-ghost badge-sm font-semibold capitalize">
        {status}
      </span>
    );
  }

  return (
    <span
      className={`badge badge-soft badge-sm gap-1.5 font-bold ${meta.badgeCls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotCls}`} />
      {meta.label}
    </span>
  );
}
