import React, { useState, useEffect, useMemo } from "react";
import { MENU_OPTIONS } from "../constants";
import { OrderItem, MenuItem, Settings } from "../types";
import { Select, QuantityStepper, SelectOption } from "./ui/FormElements";
import { useAuth } from "../context/AuthContext";

interface OrderFormProps {
  onSave: (name: string, choices: OrderItem[], note?: string | null) => void;
  onRefresh: () => void;
  isSubmitting: boolean;
  menu?: MenuItem[];
  orderingAllowed?: boolean;
  settings?: Settings | null;
  onCountdownEnd?: () => void;
}

const OrderForm: React.FC<OrderFormProps> = ({
  onSave,
  onRefresh,
  isSubmitting,
  menu = [],
  orderingAllowed = true,
  settings,
  onCountdownEnd,
}) => {
  const { user } = useAuth();
  const [choices, setChoices] = useState<OrderItem[]>([
    { item: "", quantity: 1 },
  ]);
  const [note, setNote] = useState("");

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

    onSave(user.username, validChoices, note.trim() || null);
    setChoices([{ item: "", quantity: 1 }]);
    setNote("");
  };

  const getItemPrice = (itemName: string): number => {
    const menuItem = menuItems.find((m) => m.name === itemName);
    return menuItem?.price || 0;
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-zinc-800 p-6 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-zinc-700 transition-colors duration-300"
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
        <div className="mb-5 flex items-center gap-3 px-4 py-3 bg-indigo-50 dark:bg-zinc-800/80 border border-indigo-100 dark:border-zinc-700 rounded-2xl">
          <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-zinc-700 border border-indigo-200 dark:border-zinc-600 flex items-center justify-center shrink-0 text-lg">
            🏪
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-400 dark:text-zinc-500 mb-0.5">
              Bugün sipariş verilen restoran
            </p>
            <p className="text-sm font-bold text-indigo-700 dark:text-zinc-100 truncate">
              {settings.activeRestaurantName}
            </p>
          </div>
          <span className="ml-auto shrink-0 flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/60 px-2.5 py-1 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse inline-block"></span>
            Aktif
          </span>
        </div>
      )}

      <div className="space-y-6">
        {/* Kullanıcı bilgisi */}
        {user && (
          <div className="flex items-center gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-slate-100 dark:border-zinc-700 rounded-xl">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm uppercase">
              {user.username.charAt(0)}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-white">
                {user.username}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                olarak sipariş veriyorsunuz
              </p>
            </div>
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

        {/* Toplam Fiyat */}
        {totalPrice > 0 && (
          <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                Toplam Tutar
              </span>
              <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                ₺{totalPrice.toFixed(0)}
              </span>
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
