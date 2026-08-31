import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Bell, Check, CheckCheck, History, Inbox, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { notificationService } from "../services/notificationService";
import type { AppNotification, NotificationType } from "../types";

interface NotificationCenterProps {
  refreshKey: number;
}

const DEFAULT_DOCUMENT_TITLE = "ETE Foody Office";

const TYPE_STYLES: Record<
  NotificationType,
  { emoji: string; icon: string; unread: string; newBadge: string }
> = {
  info: {
    emoji: "💡",
    icon: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
    unread:
      "border-sky-200 bg-sky-50/70 dark:border-sky-900 dark:bg-sky-950/30",
    newBadge: "bg-sky-600 text-white",
  },
  success: {
    emoji: "✅",
    icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    unread:
      "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30",
    newBadge: "bg-emerald-600 text-white",
  },
  warning: {
    emoji: "⏰",
    icon: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    unread:
      "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30",
    newBadge: "bg-amber-500 text-amber-950",
  },
  order: {
    emoji: "🍽️",
    icon: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
    unread:
      "border-violet-200 bg-violet-50/70 dark:border-violet-900 dark:bg-violet-950/30",
    newBadge: "bg-violet-600 text-white",
  },
  payment: {
    emoji: "💳",
    icon: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300",
    unread:
      "border-cyan-200 bg-cyan-50/70 dark:border-cyan-900 dark:bg-cyan-950/30",
    newBadge: "bg-cyan-600 text-white",
  },
  result: {
    emoji: "🏆",
    icon: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
    unread:
      "border-orange-200 bg-orange-50/70 dark:border-orange-900 dark:bg-orange-950/30",
    newBadge: "bg-orange-500 text-white",
  },
};

function formatDate(value: string): string {
  const date = new Date(value.endsWith("Z") ? value : `${value}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const NotificationCard: React.FC<{
  notification: AppNotification;
  onActivate: (notification: AppNotification) => void;
}> = ({ notification, onActivate }) => {
  const style = TYPE_STYLES[notification.type];
  const isActionable = Boolean(notification.actionPath);
  const content = (
    <div className="flex items-start gap-3.5">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg ${style.icon}`}
        aria-hidden="true"
      >
        {style.emoji}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className="text-sm font-black leading-snug text-slate-800 dark:text-white">
            {notification.title}
          </span>
          {notification.isRead ? (
            <span className="flex shrink-0 items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-slate-400 dark:text-zinc-500">
              <Check className="h-3 w-3" /> Okundu
            </span>
          ) : (
            <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide ${style.newBadge}`}>
              Yeni
            </span>
          )}
        </span>

        <span className="mt-1.5 block text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
          {notification.message}
        </span>

        <span className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            {formatDate(notification.createdAt)}
          </span>
          {isActionable ? (
            <span className="flex items-center gap-1 text-[10px] font-black text-violet-600 dark:text-violet-400">
              Rozetlerini yönet <ArrowRight className="h-3 w-3" />
            </span>
          ) : !notification.isRead ? (
            <span className="flex items-center gap-1 text-[10px] font-black text-violet-600 dark:text-violet-400">
              <Check className="h-3 w-3" /> Okundu işaretle
            </span>
          ) : null}
        </span>
      </span>
    </div>
  );

  if (notification.isRead && !isActionable) {
    return (
      <article className="rounded-2xl border border-slate-200/80 bg-white p-4 opacity-75 transition hover:opacity-100 dark:border-zinc-700/80 dark:bg-zinc-800/50">
        {content}
      </article>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onActivate(notification)}
      aria-label={
        isActionable
          ? `${notification.title}: rozetlerini yönet`
          : `${notification.title} bildirimini okundu işaretle`
      }
      className={`w-full rounded-2xl border p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-violet-200 motion-reduce:transform-none dark:focus:ring-violet-900 ${notification.isRead ? "border-slate-200/80 bg-white opacity-75 hover:opacity-100 dark:border-zinc-700/80 dark:bg-zinc-800/50" : style.unread}`}
    >
      {content}
    </button>
  );
};

const NotificationCenter: React.FC<NotificationCenterProps> = ({
  refreshKey,
}) => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<"unread" | "history">(
    "unread",
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((notification) => !notification.isRead),
    [notifications],
  );
  const historyNotifications = useMemo(
    () => notifications.filter((notification) => notification.isRead),
    [notifications],
  );

  const loadNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const data = await notificationService.getMine(token);
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (error) {
      console.error("Bildirimler yüklenemedi:", error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, refreshKey]);

  useEffect(() => {
    if (unreadCount === 0) {
      document.title = DEFAULT_DOCUMENT_TITLE;
      return;
    }
    const titles = [
      `🔔 ${unreadCount} yeni bildirimin var!`,
      "🧾 BORÇ VAR BORÇ!",
      `📬 ${unreadCount} yeni bildirimin var!`,
      "🙈 GÖRMEZDEN GELME!",
      "⏳ HESAP SENİ BEKLİYOR!",
      "👉 EVET SEN! BİLDİRİMİN VAR!",
    ];
    let titleIndex = 0;
    document.title = titles[titleIndex];
    const interval = window.setInterval(() => {
      titleIndex = (titleIndex + 1) % titles.length;
      document.title = titles[titleIndex];
    }, 1200);
    return () => {
      window.clearInterval(interval);
      document.title = DEFAULT_DOCUMENT_TITLE;
    };
  }, [unreadCount]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const markRead = async (notification: AppNotification) => {
    if (!token || notification.isRead) return;
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, isRead: true } : item,
      ),
    );
    setUnreadCount((current) => Math.max(0, current - 1));
    try {
      const data = await notificationService.markRead(token, notification.id);
      setUnreadCount(data.unreadCount);
    } catch {
      loadNotifications();
    }
  };

  const activateNotification = (notification: AppNotification) => {
    if (!notification.isRead) void markRead(notification);
    if (notification.actionPath) {
      setOpen(false);
      navigate(notification.actionPath);
    }
  };

  const markAllRead = async () => {
    if (!token || unreadCount === 0) return;
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, isRead: true })),
    );
    setUnreadCount(0);
    setActiveView("history");
    try {
      await notificationService.markAllRead(token);
    } catch {
      loadNotifications();
    }
  };

  const togglePanel = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setActiveView(unreadCount > 0 ? "unread" : "history");
    setOpen(true);
  };

  const notificationPanel =
    open && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-[99999]">
            <button
              type="button"
              aria-label="Bildirim merkezini kapat"
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-slate-950/45 backdrop-blur-[3px]"
            />

            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="notification-center-title"
              className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col overflow-hidden border-l border-slate-200 bg-slate-50 shadow-[0_24px_80px_-24px_rgba(15,23,42,0.45)] dark:border-zinc-800 dark:bg-zinc-950 sm:bottom-4 sm:right-4 sm:top-4 sm:rounded-[2rem] sm:border"
            >
              <header className="shrink-0 border-b border-slate-200/80 bg-white/95 px-5 pb-4 pt-5 backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-900/95 sm:rounded-t-[2rem]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50 text-indigo-600 shadow-sm dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300">
                      <Bell className="h-5 w-5" />
                      {unreadCount > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-indigo-500 ring-[3px] ring-white dark:ring-zinc-900" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-500 dark:text-indigo-300">
                        Gelen kutusu
                      </p>
                      <h2
                        id="notification-center-title"
                        className="truncate text-lg font-black tracking-tight text-slate-900 dark:text-white"
                      >
                        Bildirimler
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Kapat"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-4 focus:ring-indigo-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-white dark:focus:ring-indigo-950"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className={`mt-4 flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 ${unreadCount > 0 ? "border-indigo-100 bg-indigo-50/70 dark:border-indigo-900/50 dark:bg-indigo-950/25" : "border-emerald-100 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20"}`}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`text-2xl font-black tabular-nums ${unreadCount > 0 ? "text-indigo-600 dark:text-indigo-300" : "text-emerald-600 dark:text-emerald-300"}`}>
                      {unreadCount}
                    </span>
                    <span className="text-xs font-bold leading-snug text-slate-600 dark:text-zinc-300">
                      {unreadCount > 0 ? "okunmamış bildirimin var" : "Her şey güncel"}
                    </span>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-[10px] font-black text-indigo-600 shadow-sm ring-1 ring-indigo-100 transition hover:-translate-y-0.5 hover:shadow dark:bg-zinc-900 dark:text-indigo-300 dark:ring-indigo-900/70"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Tümünü oku
                    </button>
                  )}
                </div>
              </header>

              <nav
                aria-label="Bildirim bölümleri"
                className="shrink-0 border-b border-slate-200/80 bg-white px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-zinc-800">
                  <button
                    type="button"
                    onClick={() => setActiveView("unread")}
                    aria-pressed={activeView === "unread"}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-black transition ${
                      activeView === "unread"
                        ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/70 dark:bg-zinc-700 dark:text-indigo-300 dark:ring-zinc-600"
                        : "text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    <Inbox className="h-4 w-4" />
                    Okunmamış
                    <span
                      className={`flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[9px] ${
                        unreadCount > 0
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-200 text-slate-500 dark:bg-zinc-600 dark:text-zinc-300"
                      }`}
                    >
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveView("history")}
                    aria-pressed={activeView === "history"}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-black transition ${
                      activeView === "history"
                        ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/70 dark:bg-zinc-700 dark:text-indigo-300 dark:ring-zinc-600"
                        : "text-slate-500 hover:text-slate-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    <History className="h-4 w-4" />
                    Geçmiş
                    <span className="flex min-w-5 items-center justify-center rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] text-slate-500 dark:bg-zinc-600 dark:text-zinc-300">
                      {historyNotifications.length}
                    </span>
                  </button>
                </div>
              </nav>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {loading ? (
                  <div className="space-y-3 p-4" aria-label="Bildirimler yükleniyor">
                    {[0, 1, 2].map((item) => (
                      <div
                        key={item}
                        className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    ))}
                  </div>
                ) : activeView === "unread" ? (
                  <div className="p-4">
                    <div className="mb-3 px-1">
                      <div>
                        <h3 className="text-sm font-black text-slate-800 dark:text-white">
                          Okunmamış Bildirimler
                        </h3>
                        <p className="mt-0.5 text-[10px] text-slate-400 dark:text-zinc-500">
                          Görüntülemek için bildirime dokun
                        </p>
                      </div>
                    </div>

                    {unreadNotifications.length > 0 ? (
                      <div className="space-y-3">
                        {unreadNotifications.map((notification) => (
                          <NotificationCard
                            key={notification.id}
                            notification={notification}
                            onActivate={activateNotification}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-emerald-200 bg-emerald-50/60 px-6 text-center dark:border-emerald-900/60 dark:bg-emerald-950/20">
                        <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-100 text-3xl shadow-sm dark:bg-emerald-900/40">
                          🎉
                        </span>
                        <p className="mt-4 font-black text-slate-800 dark:text-white">
                          Yeni bildirimin yok
                        </p>
                        <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                          Her şeyi gördün. Eski bildirimlerine geçmiş bölümünden ulaşabilirsin.
                        </p>
                        {historyNotifications.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveView("history")}
                            className="mt-4 rounded-xl bg-white px-4 py-2 text-xs font-black text-emerald-700 shadow-sm transition hover:shadow-md dark:bg-zinc-800 dark:text-emerald-300"
                          >
                            Geçmişe git
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4">
                    <div className="mb-3 px-1">
                      <h3 className="text-sm font-black text-slate-800 dark:text-white">
                        Geçmiş Bildirimler
                      </h3>
                      <p className="mt-0.5 text-[10px] text-slate-400 dark:text-zinc-500">
                        Daha önce okuduğun bildirimler
                      </p>
                    </div>

                    {historyNotifications.length > 0 ? (
                      <div className="space-y-3">
                        {historyNotifications.map((notification) => (
                          <NotificationCard
                            key={notification.id}
                            notification={notification}
                            onActivate={activateNotification}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/70 px-6 text-center dark:border-zinc-800 dark:bg-zinc-900/60">
                        <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-slate-100 text-3xl dark:bg-zinc-800">
                          🗂️
                        </span>
                        <p className="mt-4 font-black text-slate-800 dark:text-white">
                          Geçmiş henüz boş
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-zinc-400">
                          Okuduğun bildirimler burada arşivlenecek.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div className="group relative h-11 w-11 shrink-0">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -inset-1 rounded-[1.1rem] bg-gradient-to-br from-fuchsia-400 via-violet-500 to-indigo-600 blur-md transition duration-300 ${
            unreadCount > 0 ? "animate-pulse opacity-55" : "opacity-20"
          }`}
        />
        <button
          type="button"
          onClick={togglePanel}
          aria-label={`Bildirimleri aç${
            unreadCount > 0 ? `, ${unreadCount} okunmamış bildirim` : ""
          }`}
          aria-expanded={open}
          title="Bildirim Merkezi"
          className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/30 bg-gradient-to-br from-fuchsia-500 via-violet-600 to-indigo-700 text-white shadow-lg shadow-violet-500/30 transition hover:-translate-y-1 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-violet-300 active:translate-y-0 active:scale-95 motion-reduce:transform-none dark:focus:ring-violet-900"
        >
          <Bell
            className={`h-5 w-5 ${
              unreadCount > 0
                ? "animate-[chatBounce_1.4s_ease-in-out_2]"
                : ""
            }`}
          />
          {unreadCount > 0 && (
            <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-indigo-600 px-1 text-[10px] font-black text-white shadow dark:border-zinc-900">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </div>
      {notificationPanel}
    </>
  );
};

export default NotificationCenter;
