import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, CheckCheck, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { notificationService } from "../services/notificationService";
import type { AppNotification, NotificationType } from "../types";

interface NotificationCenterProps {
  refreshKey: number;
}

const TYPE_STYLES: Record<
  NotificationType,
  {
    emoji: string;
    icon: string;
    unread: string;
  }
> = {
  info: {
    emoji: "💡",
    icon: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
    unread:
      "border-sky-200 bg-sky-50/70 dark:border-sky-900 dark:bg-sky-950/30",
  },

  success: {
    emoji: "✅",
    icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    unread:
      "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30",
  },

  warning: {
    emoji: "⏰",
    icon: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    unread:
      "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30",
  },

  order: {
    emoji: "🍽️",
    icon: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
    unread:
      "border-violet-200 bg-violet-50/70 dark:border-violet-900 dark:bg-violet-950/30",
  },

  payment: {
    emoji: "💳",
    icon: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
    unread:
      "border-rose-200 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30",
  },

  result: {
    emoji: "🏆",
    icon: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
    unread:
      "border-orange-200 bg-orange-50/70 dark:border-orange-900 dark:bg-orange-950/30",
  },
};

function formatDate(value: string): string {
  const date = new Date(value.endsWith("Z") ? value : `${value}Z`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

const NotificationCenter: React.FC<NotificationCenterProps> = ({
  refreshKey,
}) => {
  const { token } = useAuth();

  const [open, setOpen] = useState(false);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [unreadCount, setUnreadCount] = useState(0);

  const [loading, setLoading] = useState(true);

  /**
   * Kullanıcının bildirimlerini yükler.
   */
  const loadNotifications = useCallback(async () => {
    if (!token) {
      return;
    }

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

  /**
   * İlk açılışta veya refreshKey değiştiğinde
   * bildirimleri tekrar yükle.
   */
  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, refreshKey]);

  /**
   * Bildirim merkezi açıkken Escape'e basılırsa kapat.
   */
  useEffect(() => {
    if (!open) {
      return;
    }

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", closeOnEscape);

    return () => {
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  /**
   * Bildirim merkezi açıkken body'nin scroll olmasını engeller.
   */
  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  /**
   * Tek bir bildirimi okundu olarak işaretler.
   */
  const markRead = async (notification: AppNotification) => {
    if (!token || notification.isRead) {
      return;
    }

    /*
     * API isteğini beklemeden UI üzerinde
     * bildirimi okundu olarak göster.
     */
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id
          ? {
              ...item,
              isRead: true,
            }
          : item,
      ),
    );

    setUnreadCount((current) => Math.max(0, current - 1));

    try {
      const data = await notificationService.markRead(
        token,
        notification.id,
      );

      setUnreadCount(data.unreadCount);
    } catch {
      /*
       * API isteği başarısız olursa
       * server'daki gerçek veriyi tekrar yükle.
       */
      loadNotifications();
    }
  };

  /**
   * Bütün bildirimleri okundu olarak işaretler.
   */
  const markAllRead = async () => {
    if (!token || unreadCount === 0) {
      return;
    }

    /*
     * Önce UI'ı optimistic olarak güncelle.
     */
    setNotifications((current) =>
      current.map((notification) => ({
        ...notification,
        isRead: true,
      })),
    );

    setUnreadCount(0);

    try {
      await notificationService.markAllRead(token);
    } catch {
      /*
       * İşlem başarısızsa server verisini
       * tekrar getir.
       */
      loadNotifications();
    }
  };

  /**
   * Notification paneli.
   *
   * createPortal sayesinde bu element
   * NotificationCenter'ın bulunduğu parent içerisinde değil,
   * doğrudan document.body altında oluşturulur.
   *
   * Böylece:
   *
   * overflow-hidden
   * transform
   * filter
   * backdrop-filter
   * z-index
   *
   * gibi parent kaynaklı kırpılma problemlerinden etkilenmez.
   */
  const notificationPanel =
    open && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-[99999]">
            {/* BACKDROP */}
            <button
              type="button"
              aria-label="Bildirim merkezini kapat"
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-slate-950/35 backdrop-blur-[2px]"
            />

            {/* NOTIFICATION PANEL */}
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="notification-center-title"
              className="
                absolute
                bottom-0
                right-0
                top-0

                flex
                w-full
                max-w-md
                flex-col

                overflow-hidden

                border-l
                border-slate-200
                bg-white

                shadow-2xl

                dark:border-zinc-700
                dark:bg-zinc-900

                sm:bottom-4
                sm:right-4
                sm:top-4
                sm:rounded-3xl
                sm:border
              "
            >
              {/* HEADER */}
              <div
                className="
                  shrink-0
                  border-b
                  border-slate-200
                  bg-gradient-to-r
                  from-violet-600
                  to-indigo-700
                  p-5
                  text-white
                  dark:border-zinc-700
                  sm:rounded-t-3xl
                "
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-violet-200">
                      Foody Office
                    </p>

                    <h2
                      id="notification-center-title"
                      className="mt-1 text-xl font-black"
                    >
                      Bildirim Merkezi
                    </h2>

                    <p className="mt-1 text-xs text-violet-100">
                      {unreadCount > 0
                        ? `${unreadCount} okunmamış bildirimin var`
                        : "Her şeyi yakaladın!"}
                    </p>
                  </div>

                  {/* CLOSE */}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="
                      flex
                      h-10
                      w-10
                      shrink-0
                      items-center
                      justify-center
                      rounded-xl
                      bg-white/15
                      transition
                      hover:bg-white/25
                      focus:outline-none
                      focus:ring-2
                      focus:ring-white
                    "
                    aria-label="Kapat"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* MARK ALL AS READ */}
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="
                      mt-4
                      flex
                      items-center
                      gap-2
                      rounded-xl
                      bg-white/15
                      px-3
                      py-2
                      text-xs
                      font-bold
                      transition
                      hover:bg-white/25
                      focus:outline-none
                      focus:ring-2
                      focus:ring-white
                    "
                  >
                    <CheckCheck className="h-4 w-4" />

                    Tümünü okundu işaretle
                  </button>
                )}
              </div>

              {/* NOTIFICATION LIST */}
              <div
                className="
                  min-h-0
                  flex-1
                  space-y-3
                  overflow-y-auto
                  overscroll-contain
                  p-4
                "
              >
                {loading ? (
                  /*
                   * LOADING
                   */
                  <div className="py-16 text-center text-sm font-medium text-slate-400">
                    Bildirimler yükleniyor...
                  </div>
                ) : notifications.length === 0 ? (
                  /*
                   * EMPTY STATE
                   */
                  <div className="flex h-full min-h-64 flex-col items-center justify-center text-center">
                    <span
                      className="text-5xl"
                      aria-hidden="true"
                    >
                      🔕
                    </span>

                    <p className="mt-4 font-black text-slate-700 dark:text-zinc-200">
                      Henüz bildirim yok
                    </p>

                    <p className="mt-1 max-w-xs text-xs text-slate-400">
                      Sipariş, ödeme ve restoran duyuruları burada
                      görünecek.
                    </p>
                  </div>
                ) : (
                  /*
                   * NOTIFICATIONS
                   */
                  notifications.map((notification) => {
                    const style = TYPE_STYLES[notification.type];

                    return (
                      <button
                        type="button"
                        key={notification.id}
                        onClick={() => markRead(notification)}
                        className={`
                          w-full
                          rounded-2xl
                          border
                          p-4
                          text-left
                          transition

                          hover:-translate-y-0.5
                          hover:shadow-md

                          focus:outline-none
                          focus:ring-4
                          focus:ring-violet-200

                          motion-reduce:transform-none

                          dark:focus:ring-violet-900

                          ${
                            notification.isRead
                              ? "border-slate-200 bg-white dark:border-zinc-700 dark:bg-zinc-800/60"
                              : style.unread
                          }
                        `}
                      >
                        <div className="flex items-start gap-3">
                          {/* ICON */}
                          <span
                            className={`
                              flex
                              h-10
                              w-10
                              shrink-0
                              items-center
                              justify-center
                              rounded-xl
                              text-lg
                              ${style.icon}
                            `}
                          >
                            {style.emoji}
                          </span>

                          {/* CONTENT */}
                          <span className="min-w-0 flex-1">
                            <span className="flex items-start justify-between gap-2">
                              <span className="font-black text-slate-800 dark:text-white">
                                {notification.title}
                              </span>

                              {/* UNREAD DOT */}
                              {!notification.isRead && (
                                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-violet-500" />
                              )}
                            </span>

                            {/* MESSAGE */}
                            <span className="mt-1 block text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
                              {notification.message}
                            </span>

                            {/* DATE */}
                            <span className="mt-2 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              {formatDate(notification.createdAt)}
                            </span>
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {/* NOTIFICATION BUTTON */}
      <div className="group relative h-11 w-11 shrink-0">
        {/* BUTTON GLOW */}
        <span
          aria-hidden="true"
          className={`
            pointer-events-none
            absolute
            -inset-1
            rounded-[1.1rem]
            bg-gradient-to-br
            from-fuchsia-400
            via-violet-500
            to-indigo-600
            blur-md
            transition
            duration-300

            ${
              unreadCount > 0
                ? "animate-pulse opacity-55"
                : "opacity-20"
            }
          `}
        />

        {/* BELL BUTTON */}
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-label={`Bildirimleri aç${
            unreadCount > 0
              ? `, ${unreadCount} okunmamış bildirim`
              : ""
          }`}
          aria-expanded={open}
          className="
            relative
            flex
            h-11
            w-11
            items-center
            justify-center
            rounded-2xl
            border
            border-white/30

            bg-gradient-to-br
            from-fuchsia-500
            via-violet-600
            to-indigo-700

            text-white

            shadow-lg
            shadow-violet-500/30

            transition

            hover:-translate-y-1
            hover:scale-105

            focus:outline-none
            focus:ring-4
            focus:ring-violet-300

            active:translate-y-0
            active:scale-95

            motion-reduce:transform-none

            dark:focus:ring-violet-900
          "
          title="Bildirim Merkezi"
        >
          <Bell
            className={`
              h-5
              w-5

              ${
                unreadCount > 0
                  ? "animate-[chatBounce_1.4s_ease-in-out_2]"
                  : ""
              }
            `}
          />

          {/* UNREAD COUNT */}
          {unreadCount > 0 && (
            <span
              className="
                absolute
                -right-2
                -top-2
                flex
                h-5
                min-w-5
                items-center
                justify-center
                rounded-full
                border-2
                border-white
                bg-rose-500
                px-1
                text-[10px]
                font-black
                text-white
                shadow

                dark:border-zinc-900
              "
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* PORTAL */}
      {notificationPanel}
    </>
  );
};

export default NotificationCenter;