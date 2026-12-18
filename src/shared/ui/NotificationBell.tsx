"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { formatDate } from "../lib/utils";

interface NotificationItem {
  id: number;
  orderId: number | null;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell({
  scope,
}: {
  scope: "customer" | "admin";
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();

  const endpoint =
    scope === "admin"
      ? "/api/notifications?scope=admin"
      : "/api/notifications";

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setItems(json?.data?.items ?? []);
      setUnreadCount(Number(json?.data?.unreadCount ?? 0));
    } catch {
      // Abaikan gangguan jaringan sementara saat polling notifikasi
    }
  }, [endpoint]);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void fetchNotifications();
    }, 0);
    const interval = setInterval(() => {
      void fetchNotifications();
    }, 30_000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void fetchNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    setLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (res.ok) {
        setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
        setUnreadCount(0);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, isRead: true } : row
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
    }
    setOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Notifikasi"
        className="btn btn-ghost btn-circle btn-sm relative"
      >
        <Bell className="h-4.5 w-4.5 text-base-content/75" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-extrabold text-error-content">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-lg sm:w-96">
          <div className="flex items-center justify-between border-b border-base-200 px-4 py-3">
            <div>
              <h3 className="text-sm font-extrabold text-base-content">
                Notifikasi
              </h3>
              <p className="text-[11px] text-base-content/55">
                {unreadCount > 0
                  ? `${unreadCount} belum dibaca`
                  : "Semua sudah dibaca"}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={loading}
                onClick={handleMarkAllRead}
                className="btn btn-ghost btn-xs gap-1 rounded-full text-primary"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Tandai semua
              </button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-base-200 overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-base-content/55">
                Belum ada notifikasi.
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition hover:bg-base-200/70 ${
                    item.isRead ? "bg-base-100" : "bg-primary/5"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-base-content">
                      {item.title}
                    </span>
                    {!item.isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-base-content/70">
                    {item.message}
                  </p>
                  <span className="text-[10px] text-base-content/45">
                    {formatDate(item.createdAt)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
