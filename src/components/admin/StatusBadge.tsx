"use client";

const STATUS_STYLE: Record<string, string> = {
  pending: "badge-warning",
  processing: "badge-info",
  shipped: "badge-primary",
  delivered: "badge-accent",
  completed: "badge-success",
  cancelled: "badge-error",
};

export default function StatusBadge({ status }: { status: string }) {
  const tone = STATUS_STYLE[status] ?? "badge-ghost";
  return (
    <span className={`badge badge-soft badge-sm font-semibold capitalize ${tone}`}>
      {status}
    </span>
  );
}
