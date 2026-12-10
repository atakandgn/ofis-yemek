import React, { useState, useEffect, useMemo, useRef } from "react";
import { MENU_OPTIONS } from "../constants";
import { GameCoupon, Order, OrderItem, MenuItem, Settings } from "../types";
import { Select, QuantityStepper, SelectOption } from "./ui/FormElements";
import { useAuth } from "../context/AuthContext";

interface OrderFormProps {
  onSave: (name: string, choices: OrderItem[], note?: string | null, couponId?: number | null) => void;
  onRefresh: () => void;
  isSubmitting: boolean;
  menu?: MenuItem[];
  orderingAllowed?: boolean;
  settings?: Settings | null;
  onCountdownEnd?: () => void;
  prefillOrder?: {
    requestId: number;
    choices: OrderItem[];
    note?: string | null;
  } | null;
  coupons?: GameCoupon[];
  currentOrder?: Order | null;
  /** Kullanıcının arşivdeki en son siparişi; "Geçen seferkinin aynısı" kısayolu için. */
  lastOrder?: { choices: OrderItem[]; note?: string | null; date: string } | null;
}

const OrderForm: React.FC<OrderFormProps> = ({
  onSave,
  onRefresh,
  isSubmitting,
  menu = [],
  orderingAllowed = true,
  settings,
  onCountdownEnd,
  prefillOrder,
  coupons = [],
  currentOrder,
  lastOrder,
}) => {
  const { user } = useAuth();
  const [choices, setChoices] = useState<OrderItem[]>([
    { item: "", quantity: 1 },
  ]);
  const [note, setNote] = useState("");
  const [selectedCouponId, setSelectedCouponId] = useState<number | null>(null);

  useEffect(() => {
    setSelectedCouponId(currentOrder?.coupon?.id ?? null);
  }, [currentOrder?.coupon?.id]);


  // Geri sayım state
  const [countdown, setCountdown] = useState<{
    hours: number;
    minutes: number;
    seconds: number;
    totalSeconds: number;
    totalDuration: number;
  } | null>(null);

  useEffect(() => {
    if (!settings || !orderingAllowed) {
      setCountdown(null);
      return;
    }

    const calcCountdown = () => {
      const now = new Date();
      const [endH, endM] = (settings.orderEndTime || "11:00")
        .split(":")
        .map(Number);
      const [startH, startM] = (settings.orderStartTime || "09:00")
        .split(":")
        .map(Number);

      const endTime = new Date(now);
      endTime.setHours(endH, endM, 0, 0);

      const startTime = new Date(now);
      startTime.setHours(startH, startM, 0, 0);

      const totalDuration = (endTime.getTime() - startTime.getTime()) / 1000;
      const diff = Math.max(
        0,
        Math.floor((endTime.getTime() - now.getTime()) / 1000),
      );

      if (diff <= 0) {
        setCountdown(null);
        if (onCountdownEnd) {
          onCountdownEnd();
        }
        return;
      }

      setCountdown({
        hours: Math.floor(diff / 3600),
        minutes: Math.floor((diff % 3600) / 60),
        seconds: diff % 60,
        totalSeconds: diff,
        totalDuration: Math.max(totalDuration, 1),
      });
    };

    calcCountdown();
    const interval = setInterval(calcCountdown, 1000);
    return () => clearInterval(interval);
  }, [settings, orderingAllowed]);

  // Aktif menü öğelerini kullan, yoksa constants'tan al
  const menuItems = useMemo(() => {
    if (menu && menu.length > 0) {
      return menu.filter((m) => m.active);
    }
    return MENU_OPTIONS.map((name, index) => ({
      id: index,
      name,
      price: 0,
      active: true,
    }));
  }, [menu]);

  const [prefillNotice, setPrefillNotice] = useState<string | null>(null);

  /** Menüde artık olmayan ürünleri atlayarak formu doldurur. */
  const applyChoices = (items: OrderItem[], nextNote?: string | null) => {
    const available = new Set(menuItems.map((m) => m.name));
    const kept = items.filter((c) => available.has(c.item));
    const skipped = items.filter((c) => !available.has(c.item)).map((c) => c.item);
    setChoices(
      kept.length > 0
        ? kept.map((c) => ({ item: c.item, quantity: c.quantity }))
        : [{ item: "", quantity: 1 }],
    );
    setNote(nextNote ?? "");
    setPrefillNotice(
      skipped.length > 0
        ? `Bugünkü menüde olmadığı için eklenmedi: ${skipped.join(", ")}`
        : null,
    );
  };

  useEffect(() => {
    if (!prefillOrder) return;
    applyChoices(prefillOrder.choices, prefillOrder.note);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillOrder]);

  // ── Şansıma ne çıkarsa ────────────────────────────────────────────────────
  const [rollingName, setRollingName] = useState<string | null>(null);
  const rollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (rollTimer.current) clearInterval(rollTimer.current);
  }, []);

  const handleLuckyPick = () => {
    if (menuItems.length === 0 || rollTimer.current) return;
    const pick = () => menuItems[Math.floor(Math.random() * menuItems.length)];
    const finish = () => {
      const chosen = pick();
      setRollingName(null);
      applyChoices([{ item: chosen.name, quantity: 1 }], note);
      setPrefillNotice(`🎲 Şansına ${chosen.name} çıktı! Beğenmezsen değiştirebilirsin.`);
    };
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return finish();

    const startedAt = Date.now();
    rollTimer.current = setInterval(() => {
      if (Date.now() - startedAt >= 1400) {
        clearInterval(rollTimer.current!);
        rollTimer.current = null;
        finish();
        return;
      }
      setRollingName(pick().name);
    }, 90);
  };

  const showRepeatLast = Boolean(lastOrder && !currentOrder && lastOrder.choices.length > 0);

  // Select options for menu
  const menuSelectOptions: SelectOption[] = useMemo(() => {
    return menuItems.map((item) => ({
      value: item.name,
      label: item.name,
      icon: "🍽️",
      description: item.price > 0 ? `₺${item.price}` : undefined,
    }));
  }, [menuItems]);

  // Toplam fiyatı hesapla
  const totalPrice = useMemo(() => {
    return choices.reduce((sum, choice) => {
      const menuItem = menuItems.find((m) => m.name === choice.item);
      if (menuItem) {
        return sum + menuItem.price * choice.quantity;
      }
      return sum;
    }, 0);
  }, [choices, menuItems]);
  const selectedCoupon = coupons.find(
    (coupon) =>
      coupon.id === selectedCouponId &&
      (coupon.status === "available" || coupon.status === "applied"),
  );
  const discountAmount = selectedCoupon
    ? Number(((totalPrice * selectedCoupon.discountPercent) / 100).toFixed(2))
    : 0;
  const discountedTotal = Number((totalPrice - discountAmount).toFixed(2));

  const handleAddRow = () => {
    setChoices([...choices, { item: "", quantity: 1 }]);
  };

  const handleRemoveRow = (index: number) => {
    if (choices.length === 1) return;
    setChoices(choices.filter((_, i) => i !== index));
  };

  const handleChoiceChange = (
    index: number,
    field: keyof OrderItem,
    value: string | number,
  ) => {
    const newChoices = [...choices];
    newChoices[index] = { ...newChoices[index], [field]: value };
    setChoices(newChoices);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.username) return;

    const validChoices = choices.filter((c) => c.item !== "");
    if (validChoices.length === 0) return;

    onSave(user.username, validChoices, note.trim() || null, selectedCouponId);
    setChoices([{ item: "", quantity: 1 }]);
    setNote("");
    setPrefillNotice(null);
  };

  const getItemPrice = (itemName: string): number => {
    const menuItem = menuItems.find((m) => m.name === itemName);
    return menuItem?.price || 0;
  };

  return (
    <form
      id="order-form"
      onSubmit={handleSubmit}
      className="scroll-mt-28 bg-white dark:bg-zinc-800 p-6 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-zinc-700 transition-colors duration-300"
    >
      <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-6 flex items-center gap-2">
        <span className="w-2 h-6 bg-indigo-600 rounded-full"></span>
        Sipariş Oluştur
      </h2>

      {/* Sipariş Bitiş Geri Sayım */}
      {countdown &&
        orderingAllowed &&
        (() => {
          const ratio = countdown.totalSeconds / countdown.totalDuration;
          const urgency =
            ratio < 0.15 ? "critical" : ratio < 0.35 ? "warning" : "normal";
          const colors = {
            normal: {
              bg: "bg-emerald-50 dark:bg-emerald-900/20",
              border: "border-emerald-200 dark:border-emerald-900/40",
              text: "text-emerald-700 dark:text-emerald-300",
              digitBg: "bg-emerald-100 dark:bg-emerald-900/40",
              digitText: "text-emerald-800 dark:text-emerald-200",
              bar: "bg-emerald-500",
              barBg: "bg-emerald-200 dark:bg-emerald-900/40",
              icon: "🟢",
            },
            warning: {
              bg: "bg-amber-50 dark:bg-amber-900/20",
              border: "border-amber-200 dark:border-amber-900/40",
              text: "text-amber-700 dark:text-amber-300",
              digitBg: "bg-amber-100 dark:bg-amber-900/40",
              digitText: "text-amber-800 dark:text-amber-200",
              bar: "bg-amber-500",
              barBg: "bg-amber-200 dark:bg-amber-900/40",
              icon: "🟡",
            },
            critical: {
              bg: "bg-rose-50 dark:bg-rose-900/20",
              border: "border-rose-200 dark:border-rose-900/40",
              text: "text-rose-700 dark:text-rose-300",
              digitBg: "bg-rose-100 dark:bg-rose-900/40",
              digitText: "text-rose-800 dark:text-rose-200",
              bar: "bg-rose-500",
              barBg: "bg-rose-200 dark:bg-rose-900/40",
              icon: "🔴",
            },
          };
          const c = colors[urgency];
          const pad = (n: number) => n.toString().padStart(2, "0");
          return (
            <div
              className={`mb-5 p-4 rounded-xl border ${c.bg} ${c.border} transition-all duration-500`}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`text-xs font-bold ${c.text} flex items-center gap-1.5`}
                >
                  {c.icon} Sipariş kapanışına kalan süre
                </span>
                <span
                  className={`text-[10px] font-semibold ${c.text} opacity-70`}
                >
                  {settings?.orderStartTime} – {settings?.orderEndTime}
                </span>
              </div>
              <div className="flex items-center gap-1.5 justify-center my-2">
                {countdown.hours > 0 && (
                  <>
                    <div
                      className={`${c.digitBg} rounded-lg px-2.5 py-1.5 min-w-[2.5rem] text-center`}
                    >
                      <span
                        className={`text-xl font-extrabold ${c.digitText} tabular-nums`}
                      >
                        {pad(countdown.hours)}
                      </span>
                    </div>
                    <span
                      className={`text-lg font-bold ${c.digitText} opacity-60`}
                    >
                      :
                    </span>
                  </>
                )}
                <div
                  className={`${c.digitBg} rounded-lg px-2.5 py-1.5 min-w-[2.5rem] text-center`}
                >
                  <span
                    className={`text-xl font-extrabold ${c.digitText} tabular-nums`}
                  >
                    {pad(countdown.minutes)}
                  </span>
                </div>
                <span className={`text-lg font-bold ${c.digitText} opacity-60`}>
                  :
                </span>
                <div
                  className={`${c.digitBg} rounded-lg px-2.5 py-1.5 min-w-[2.5rem] text-center`}
                >
                  <span
                    className={`text-xl font-extrabold ${c.digitText} tabular-nums`}
                  >
                    {pad(countdown.seconds)}
                  </span>
                </div>
              </div>
              <div
                className={`h-1.5 rounded-full ${c.barBg} overflow-hidden mt-2`}
              >
                <div
                  className={`h-full rounded-full ${c.bar} transition-all duration-1000 ease-linear`}
                  style={{ width: `${Math.max(ratio * 100, 0.5)}%` }}
                />
              </div>
            </div>
          );
        })()}

      {!orderingAllowed && (
        <div className="mb-6 p-2 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-900/30 rounded-xl">
          <p className="text-rose-600 dark:text-rose-400 text-sm font-medium flex items-center gap-2">
            <span className="text-lg">🔒</span>
            Şu anda sipariş verilemez
          </p>
        </div>
      )}

      {/* Aktif Restoran */}
      {orderingAllowed && settings?.activeRestaurantName && (
        <div
          className="
            relative mb-6 overflow-hidden
            rounded-2xl border border-indigo-100 dark:border-indigo-900
            bg-gradient-to-br
            from-indigo-50/70 to-slate-50
            dark:from-zinc-800 dark:to-zinc-900/80
            p-4
            shadow-sm shadow-slate-200/50
            dark:shadow-none
          "
        >
          {/* Dekoratif arka plan */}
          <div
            className="
        pointer-events-none absolute -right-8 -top-8
        h-28 w-28 rounded-full
        bg-indigo-200/30 blur-2xl
        dark:bg-indigo-600/10
      "
          />

          <div
            className="
        pointer-events-none absolute -bottom-10 left-20
        h-24 w-24 rounded-full
        bg-violet-200/30 blur-2xl
        dark:bg-violet-600/10
      "
          />

          <div className="relative flex items-center gap-4">

            {/* Restoran ikonu */}
            <div
              className="
          flex h-12 w-12 shrink-0 items-center justify-center
          rounded-2xl
          bg-gradient-to-br from-indigo-500 to-violet-600
          text-xl text-white
          shadow-lg shadow-indigo-200/70
          dark:shadow-none
        "
            >
              🍽️
            </div>

            {/* Restoran bilgisi */}
            <div className="min-w-0 flex-1">

              <div className="mb-1 flex items-center gap-2">
                <span
                  className="
              text-[10px] font-extrabold uppercase
              tracking-[0.16em]
              text-indigo-500
              dark:text-indigo-400
            "
                >
                  Bugünün Restoranı
                </span>

                <span
                  className="
              flex items-center gap-1.5
              rounded-full
              bg-emerald-50
              px-2 py-0.5
              text-[9px] font-extrabold
              text-emerald-600
              ring-1 ring-emerald-100
              dark:bg-emerald-900/20
              dark:text-emerald-400
              dark:ring-emerald-800/40
            "
                >
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  </span>

                  SİPARİŞ AÇIK
                </span>
              </div>

              <p
                className="
            truncate text-lg font-extrabold
            tracking-tight
            text-slate-800
            dark:text-white
          "
              >
                {settings.activeRestaurantName}
              </p>

              <p className="mt-0.5 text-xs font-medium text-slate-400 dark:text-zinc-500">
                Siparişinizi aşağıdan oluşturabilirsiniz
              </p>
            </div>

            {/* Sağ dekor: mini sipariş fişi */}
            <div
              aria-hidden="true"
              className="relative hidden h-12 w-16 shrink-0 sm:block"
            >
              <div className="absolute inset-y-1 left-2 right-1 rotate-6 rounded-xl bg-violet-300/40 dark:bg-violet-500/15" />
              <div className="absolute inset-y-1 left-1 right-2 -rotate-6 rounded-xl bg-indigo-300/50 dark:bg-indigo-500/20" />

              <div className="absolute inset-0 flex flex-col justify-center gap-1 rounded-xl border border-white/80 bg-white/85 px-3 shadow-md shadow-indigo-200/50 backdrop-blur-sm dark:border-zinc-700 dark:bg-zinc-800/90 dark:shadow-none">
                <span className="h-1 w-7 rounded-full bg-indigo-400/80 dark:bg-indigo-400/70" />
                <span className="h-1 w-9 rounded-full bg-slate-200 dark:bg-zinc-600" />
                <span className="h-1 w-5 rounded-full bg-slate-200 dark:bg-zinc-600" />
              </div>

              <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm ring-2 ring-indigo-50 dark:ring-zinc-800">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-3 w-3"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
              </span>
            </div>

          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Kullanıcı bilgisi */}
        {user && (
          <div
            className="
      relative overflow-hidden
      rounded-2xl
      border border-slate-200 dark:border-zinc-700
      bg-slate-50/70 dark:bg-zinc-800/70
      p-4
    "
          >
            <div className="flex items-center gap-4">
              {/* Avatar */}
              <div
                className="
          flex h-12 w-12 shrink-0 items-center justify-center
          rounded-2xl
          bg-indigo-600
          text-white
          text-base font-extrabold uppercase
          shadow-sm shadow-indigo-200/60
          dark:shadow-none
        "
              >
                {user.username
                  .split(" ")
                  .map((part) => part.charAt(0))
                  .slice(0, 2)
                  .join("")}
              </div>

              {/* Kullanıcı bilgisi */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-extrabold text-slate-800 dark:text-white">
                    {user.username}
                  </p>

                  {user.role === "admin" && (
                    <span
                      className="
                rounded-full
                bg-indigo-100 dark:bg-indigo-900/30
                px-2 py-0.5
                text-[9px] font-extrabold uppercase tracking-wider
                text-indigo-600 dark:text-indigo-400
              "
                    >
                      Admin
                    </span>
                  )}
                </div>

                <p className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                  Bu hesap ile sipariş veriyorsunuz
                </p>
              </div>

              {/* Aktif kullanıcı */}
              <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Online
              </div>
            </div>

            {/* İstatistikler */}
            {user.stats && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div
                  className="
            rounded-xl
            border border-slate-200 dark:border-zinc-700
            bg-white/70 dark:bg-zinc-900/30
            px-3 py-2.5
          "
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Toplam Sipariş
                  </p>

                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-sm">🛍️</span>

                    <span className="text-base font-extrabold text-slate-800 dark:text-white">
                      {user.stats.totalOrders}
                    </span>
                  </div>
                </div>

                <div
                  className="
            rounded-xl
            border border-slate-200 dark:border-zinc-700
            bg-white/70 dark:bg-zinc-900/30
            px-3 py-2.5
          "
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Toplam Harcama
                  </p>

                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-sm">💳</span>

                    <span className="text-base font-extrabold text-indigo-600 dark:text-indigo-400">
                      ₺{user.stats.totalSpent.toLocaleString("tr-TR")}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
              Seçimler
            </label>
            <span className="text-[10px] uppercase font-black text-slate-400 dark:text-slate-600 tracking-widest">
              Adet & Ürün
            </span>
          </div>

          {orderingAllowed && (
            <div className="flex flex-wrap gap-2">
              {showRepeatLast && lastOrder && (
                <button
                  type="button"
                  onClick={() => applyChoices(lastOrder.choices, lastOrder.note)}
                  disabled={rollingName !== null}
                  title={lastOrder.choices.map((c) => `${c.quantity}x ${c.item}`).join(", ")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
                >
                  <span aria-hidden="true">↻</span> Geçen seferkinin aynısı
                </button>
              )}
              <button
                type="button"
                onClick={handleLuckyPick}
                disabled={rollingName !== null || menuItems.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/60"
              >
                <span aria-hidden="true" className={rollingName ? "inline-block animate-spin" : ""}>🎲</span>
                {rollingName ? (
                  <span className="min-w-[7rem] text-left" aria-live="polite">{rollingName}</span>
                ) : (
                  "Şansıma ne çıkarsa"
                )}
              </button>
            </div>
          )}

          {prefillNotice && (
            <p role="status" className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
              {prefillNotice}
            </p>
          )}

          <div className="space-y-3">
            {choices.map((choice, index) => (
              <div
                key={index}
                className="flex gap-3 items-start animate-scale-in"
              >
                <div className="pt-0.5">
                  <QuantityStepper
                    value={choice.quantity}
                    onChange={(val) =>
                      handleChoiceChange(index, "quantity", val)
                    }
                    disabled={!orderingAllowed}
                  />
                </div>
                <div className="flex-1">
                  <Select
                    value={choice.item}
                    onChange={(val) => handleChoiceChange(index, "item", val)}
                    options={menuSelectOptions}
                    placeholder="Ürün seç..."
                    disabled={!orderingAllowed}
                    required
                  />
                </div>
                {/* Satır fiyatı */}
                {choice.item && getItemPrice(choice.item) > 0 && (
                  <div className="w-16 pt-2.5 text-right flex-shrink-0">
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      ₺
                      {(getItemPrice(choice.item) * choice.quantity).toFixed(0)}
                    </span>
                  </div>
                )}
                {choices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(index)}
                    disabled={!orderingAllowed}
                    className="mt-1 p-2 text-slate-300 dark:text-slate-600 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-5 w-5"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAddRow}
            disabled={!orderingAllowed}
            className="group w-full py-3 rounded-xl text-sm font-bold transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed
              border-2 border-dashed border-slate-400 dark:border-zinc-700
              text-slate-500 dark:text-zinc-500
              hover:border-indigo-400 dark:hover:border-indigo-500
              hover:text-indigo-600 dark:hover:text-indigo-400
              hover:bg-indigo-50 dark:hover:bg-indigo-900/10
              hover:scale-[1.01] active:scale-[0.99]"
          >
            <span className="w-6 h-6 rounded-full border-2 border-current flex items-center justify-center transition-transform duration-300 group-hover:rotate-90">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-3.5 w-3.5"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z"
                  clipRule="evenodd"
                />
              </svg>
            </span>
            Başka Bir Şey Ekle
          </button>
        </div>

        {coupons.length > 0 && (
          <div className="space-y-3 rounded-2xl border border-violet-100 bg-violet-50/60 p-4 dark:border-violet-900/40 dark:bg-violet-950/20">
            <div>
              <p className="text-sm font-black text-violet-700 dark:text-violet-300">🎟️ Kuponlarım</p>
              <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-zinc-400">Bir siparişte yalnızca bir kupon kullanabilirsin.</p>
            </div>
            <select
              value={selectedCouponId ?? ""}
              onChange={(event) => setSelectedCouponId(event.target.value ? Number(event.target.value) : null)}
              disabled={!orderingAllowed}
              className="w-full rounded-xl border border-violet-200 bg-white px-3 py-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-violet-400 dark:border-violet-900 dark:bg-zinc-800 dark:text-zinc-200"
            >
              <option value="">Kupon kullanma</option>
              {coupons.map((coupon) => (
                <option
                  key={coupon.id}
                  value={coupon.id}
                  disabled={coupon.status !== "available" && !(coupon.status === "applied" && currentOrder?.coupon?.id === coupon.id)}
                >
                  %{coupon.discountPercent} · {coupon.code} · {coupon.expiresOn} · {coupon.status === "used" ? "Kullanıldı" : coupon.status === "expired" ? "Süresi doldu" : coupon.status === "applied" ? "Bu siparişte" : "Kullanılabilir"}
                </option>
              ))}
            </select>
            {selectedCoupon && (
              <p className="text-[11px] font-bold text-violet-600 dark:text-violet-300">
                {selectedCoupon.code} · Son kullanım {new Date(`${selectedCoupon.expiresOn}T12:00:00`).toLocaleDateString("tr-TR")}
              </p>
            )}
          </div>
        )}

        {/* Toplam Fiyat */}
        {totalPrice > 0 && (
          <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                Toplam Tutar
              </span>
              <div className="text-right">
                {discountAmount > 0 && (
                  <p className="text-xs font-bold text-slate-400 line-through">₺{totalPrice.toFixed(2)}</p>
                )}
                <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  ₺{discountedTotal.toFixed(2)}
                </span>
                {selectedCoupon && <p className="text-[10px] font-black text-violet-600 dark:text-violet-300">%{selectedCoupon.discountPercent} kupon indirimi</p>}
              </div>
            </div>
          </div>
        )}

        {/* Sipariş Notu */}
        <div className="space-y-2">
          <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
            Sipariş Notu <span className="font-normal text-slate-400 dark:text-slate-500">(isteğe bağlı)</span>
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={!orderingAllowed}
            maxLength={200}
            rows={2}
            placeholder="Ek istek veya not ekleyin..."
            className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-zinc-600 bg-white dark:bg-zinc-700/50 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-zinc-500 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400 dark:focus:ring-indigo-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          />
          {note.length > 0 && (
            <p className="text-right text-[11px] text-slate-400 dark:text-slate-600">{note.length}/200</p>
          )}
        </div>

        <div className="pt-6">
          <button
            type="submit"
            disabled={isSubmitting || !orderingAllowed}
            className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold py-4 px-6 rounded-2xl shadow-lg shadow-indigo-200 dark:shadow-none transition-all hover-lift disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            {isSubmitting ? (
              <>
                <svg
                  className="animate-spin h-5 w-5 text-white"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Gönderiliyor...
              </>
            ) : !orderingAllowed ? (
              "🔒 Sipariş Kapalı"
            ) : (
              "Siparişi Kaydet"
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

export default OrderForm;
