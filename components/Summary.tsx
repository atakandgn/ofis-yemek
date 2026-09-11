import React, { useMemo, useState } from "react";
import { MessageSquareText, X } from "lucide-react";
import { Order, MenuItem } from "../types";

interface SummaryProps {
  orders: Order[];
  menu?: MenuItem[];
}

const Summary: React.FC<SummaryProps> = ({ orders, menu = [] }) => {
  const [showNotes, setShowNotes] = useState(false);

  // Özet yalnızca sipariş edilen ürünleri, her ürün için tek satırda gösterir.
  const menuItems = useMemo(() => {
    const items = new Map<string, MenuItem>();
    for (const order of orders) {
      for (const choice of order.choices) {
        if (choice.quantity <= 0 || items.has(choice.item)) continue;
        const currentItem = menu.find((item) => item.name === choice.item);
        items.set(choice.item, currentItem ?? {
          id: items.size,
          name: choice.item,
          price: choice.price ?? 0,
          active: true,
        });
      }
    }
    return Array.from(items.values());
  }, [menu, orders]);

  const allMenuNames = menuItems.map((m) => m.name);

  // Her ürünün toplam adedini hesapla
  const totals = useMemo(() => {
    return allMenuNames.reduce(
      (acc, option) => {
        let totalForItem = 0;

        orders.forEach((order) => {
          order.choices.forEach((choice) => {
            if (choice.item === option) {
              totalForItem += choice.quantity;
            }
          });
        });

        acc[option] = totalForItem;

        return acc;
      },
      {} as Record<string, number>,
    );
  }, [orders, allMenuNames]);

  // Genel ürün toplamı
  const grandTotal = useMemo(() => {
    return (Object.values(totals) as number[]).reduce(
      (sum, count) => sum + count,
      0,
    );
  }, [totals]);

  // Sipariş notları
  const orderNotes = useMemo(
    () =>
      orders
        .map((order) => ({
          name: order.name,
          note: order.note?.trim(),
        }))
        .filter(({ note }) => Boolean(note && note.length > 0)),
    [orders],
  );

  // Toplam fiyat hesapla
  const totalPrice = useMemo(() => {
    let total = 0;

    orders.forEach((order) => {
      if ((order.discountPercent ?? 0) > 0) {
        total += order.totalPrice;
        return;
      }
      order.choices.forEach((choice) => {
        const menuItem = menuItems.find(
          (menuItem) => menuItem.name === choice.item,
        );

        if (menuItem) {
          total += menuItem.price * choice.quantity;
        }
      });
    });

    return total;
  }, [orders, menuItems]);

  // Ödenen tutar
  const paidPrice = useMemo(() => {
    let total = 0;

    orders.forEach((order) => {
      if (!order.isPaid) {
        return;
      }

      if ((order.discountPercent ?? 0) > 0) {
        total += order.totalPrice;
        return;
      }

      order.choices.forEach((choice) => {
        const menuItem = menuItems.find(
          (menuItem) => menuItem.name === choice.item,
        );

        if (menuItem) {
          total += menuItem.price * choice.quantity;
        }
      });
    });

    return total;
  }, [orders, menuItems]);

  // Eksik kalan tutar
  const remainingPrice = totalPrice - paidPrice;

  const getItemPrice = (itemName: string): number => {
    const menuItem = menuItems.find((m) => m.name === itemName);

    return menuItem?.price || 0;
  };

  return (
    <div className="relative overflow-visible rounded-3xl border border-slate-100 bg-white p-8 shadow-xl shadow-slate-200/50 transition-colors duration-300 dark:border-zinc-700 dark:bg-zinc-800 dark:shadow-none">
      {/* Header */}
      <div className="relative z-30 mb-6 flex items-center justify-between gap-3">
        <h2 className="relative flex items-center gap-2 text-xl font-bold text-slate-800 dark:text-slate-100">
          <span className="h-6 w-2 rounded-full bg-violet-500" />

          Sipariş Özeti
        </h2>

        {/* Sipariş Notları */}
        {orderNotes.length > 0 && (
          <div className="relative">
            {/* Notlar Butonu */}
            <button
              type="button"
              onClick={() => setShowNotes((prev) => !prev)}
              aria-expanded={showNotes}
              aria-label="Sipariş notlarını göster"
              className="
                flex items-center gap-2
                rounded-xl
                border border-violet-200
                bg-violet-50
                px-3 py-1.5
                text-xs font-bold text-violet-600
                shadow-sm
                transition-all duration-200
                hover:border-violet-300
                hover:bg-violet-100
                hover:shadow-md
                active:scale-95
                dark:border-violet-800/60
                dark:bg-violet-900/20
                dark:text-violet-300
                dark:hover:border-violet-700
                dark:hover:bg-violet-900/30
              "
            >
              <MessageSquareText size={15} />

              <span>Notlar</span>

              <span
                className="
                  flex h-5 min-w-5
                  items-center justify-center
                  rounded-full
                  bg-violet-600
                  px-1.5
                  text-[10px] font-black
                  text-white
                  dark:bg-violet-500
                "
              >
                {orderNotes.length}
              </span>
            </button>

            {/* Notes Popover */}
            {showNotes && (
              <div
                className="
                  absolute right-0 top-full z-50 mt-3
                  w-[340px]
                  overflow-hidden
                  rounded-2xl
                  border border-slate-200
                  bg-white
                  shadow-2xl shadow-slate-300/50
                  dark:border-zinc-700
                  dark:bg-zinc-800
                  dark:shadow-black/30
                "
              >
                {/* Popover Arrow */}
                <div
                  className="
                    absolute -top-1.5 right-5
                    h-3 w-3
                    rotate-45
                    border-l border-t
                    border-slate-200
                    bg-slate-50
                    dark:border-zinc-700
                    dark:bg-zinc-900
                  "
                />

                {/* Notes Header */}
                <div
                  className="
                    relative
                    flex items-center justify-between
                    border-b border-slate-100
                    bg-slate-50/80
                    px-4 py-3
                    dark:border-zinc-700
                    dark:bg-zinc-900/50
                  "
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="
                        flex h-9 w-9
                        items-center justify-center
                        rounded-xl
                        bg-violet-100
                        text-violet-600
                        dark:bg-violet-900/30
                        dark:text-violet-300
                      "
                    >
                      <MessageSquareText size={17} />
                    </div>

                    <div>
                      <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                        Sipariş Notları
                      </p>

                      <p className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                        {orderNotes.length} adet not bulunuyor
                      </p>
                    </div>
                  </div>

                  {/* Close */}
                  <button
                    type="button"
                    onClick={() => setShowNotes(false)}
                    aria-label="Notları kapat"
                    className="
                      flex h-8 w-8
                      items-center justify-center
                      rounded-lg
                      text-slate-400
                      transition-all
                      hover:bg-slate-200
                      hover:text-slate-700
                      active:scale-90
                      dark:text-zinc-500
                      dark:hover:bg-zinc-700
                      dark:hover:text-slate-200
                    "
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Notes List */}
                <div className="max-h-[320px] space-y-2.5 overflow-y-auto p-3">
                  {orderNotes.map(({ name, note }, index) => (
                    <div
                      key={`${name}-${index}`}
                      className="
                        group/note
                        flex gap-3
                        rounded-xl
                        border border-slate-100
                        bg-white
                        p-3
                        transition-all duration-200
                        hover:border-violet-200
                        hover:bg-violet-50/40
                        hover:shadow-sm
                        dark:border-zinc-700/70
                        dark:bg-zinc-800
                        dark:hover:border-violet-900
                        dark:hover:bg-violet-900/10
                      "
                    >
                      {/* Avatar */}
                      <div
                        className="
                          flex h-9 w-9
                          shrink-0 items-center justify-center
                          rounded-xl
                          bg-gradient-to-br
                          from-violet-500 to-indigo-600
                          text-xs font-black
                          uppercase text-white
                          shadow-sm
                        "
                      >
                        {name?.charAt(0) || "?"}
                      </div>

                      {/* Note Content */}
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span
                            className="
                              truncate
                              text-sm font-extrabold
                              text-slate-700
                              dark:text-slate-100
                            "
                          >
                            {name}
                          </span>

                          <span
                            className="
                              shrink-0
                              rounded-md
                              bg-violet-50
                              px-1.5 py-0.5
                              text-[8px] font-black
                              uppercase tracking-wider
                              text-violet-500
                              dark:bg-violet-900/20
                              dark:text-violet-400
                            "
                          >
                            Not
                          </span>
                        </div>

                        <p
                          className="
                            break-words
                            text-[13px]
                            leading-relaxed
                            text-slate-500
                            dark:text-slate-400
                          "
                        >
                          {note}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Notes Footer */}
                <div
                  className="
                    border-t border-slate-100
                    bg-slate-50/60
                    px-4 py-2.5
                    text-center
                    text-[10px] font-medium
                    text-slate-400
                    dark:border-zinc-700
                    dark:bg-zinc-900/30
                    dark:text-zinc-500
                  "
                >
                  Siparişlere eklenen özel notlar dikkate alınmayacaktır.
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Menü Özeti */}
      <div className="relative space-y-4">
        {allMenuNames.map((option) => {
          const price = getItemPrice(option);
          const itemTotal = totals[option] * price;

          return (
            <div
              key={option}
              className="group flex items-center justify-between"
            >
              {/* Ürün Adı */}
              <div className="flex-1">
                <span
                  className="
                    font-medium capitalize
                    text-slate-500
                    transition-colors
                    group-hover:text-slate-800
                    dark:text-slate-400
                    dark:group-hover:text-slate-200
                  "
                >
                  {option}
                </span>

                {price > 0 && (
                  <span className="ml-2 text-xs text-slate-400 dark:text-zinc-500">
                    (₺{price})
                  </span>
                )}
              </div>

              {/* Fiyat + Adet */}
              <div className="flex items-center gap-2">
                {price > 0 && totals[option] > 0 && (
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    ₺{itemTotal}
                  </span>
                )}

                <div
                  className={`h-[1px] w-8 transition-all ${
                    totals[option] > 0
                      ? "bg-indigo-100 dark:bg-indigo-900/30"
                      : "bg-transparent"
                  }`}
                />

                <span
                  className={`
                    min-w-[40px]
                    rounded-xl
                    px-3 py-1.5
                    text-center
                    font-extrabold
                    transition-all
                    ${
                      totals[option] > 0
                        ? "scale-105 bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-md dark:shadow-none"
                        : "bg-slate-50 text-slate-300 dark:bg-zinc-700 dark:text-zinc-400"
                    }
                  `}
                >
                  {totals[option]}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Genel Toplam */}
      <div className="relative mt-8 border-t border-slate-100 pt-6 transition-colors dark:border-slate-700">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-600">
              Genel Toplam
            </p>

            <span className="text-lg font-bold text-slate-800 dark:text-slate-200">
              Toplam Ürün
            </span>
          </div>

          <div className="text-right">
            <span
              className="
                bg-gradient-to-r
                from-indigo-600 to-violet-600
                bg-clip-text
                text-4xl font-black
                text-transparent
              "
            >
              {grandTotal}
            </span>
          </div>
        </div>

        {/* Toplam Fiyat */}
        {totalPrice > 0 && (
          <div className="space-y-2">
            {/* Toplam Tutar */}
            <div
              className="
                flex items-center justify-between
                rounded-xl
                border border-emerald-100
                bg-gradient-to-r
                from-emerald-50 to-teal-50
                p-4
                dark:border-emerald-900/30
                dark:from-emerald-900/20
                dark:to-teal-900/20
              "
            >
              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                Toplam Tutar
              </span>

              <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                ₺{totalPrice.toFixed(0)}
              </span>
            </div>

            {/* Ödenen / Eksik */}
            <div className="grid grid-cols-2 gap-2">
              {/* Ödenen */}
              <div
                className="
                  flex flex-col
                  rounded-xl
                  border border-emerald-100
                  bg-emerald-50
                  p-3
                  dark:border-emerald-900/30
                  dark:bg-emerald-900/20
                "
              >
                <span
                  className="
                    mb-0.5
                    text-[10px]
                    font-black
                    uppercase
                    tracking-wider
                    text-emerald-600
                    dark:text-emerald-500
                  "
                >
                  Ödenen Tutar
                </span>

                <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  ₺{paidPrice.toFixed(0)}
                </span>
              </div>

              {/* Eksik */}
              <div
                className={`
                  flex flex-col
                  rounded-xl
                  border
                  p-3
                  ${
                    remainingPrice <= 0
                      ? "border-emerald-100 bg-emerald-50 dark:border-emerald-900/30 dark:bg-emerald-900/20"
                      : "border-rose-100 bg-rose-50 dark:border-rose-900/30 dark:bg-rose-900/20"
                  }
                `}
              >
                <span
                  className={`
                    mb-0.5
                    text-[10px]
                    font-black
                    uppercase
                    tracking-wider
                    ${
                      remainingPrice <= 0
                        ? "text-emerald-600 dark:text-emerald-500"
                        : "text-rose-500 dark:text-rose-400"
                    }
                  `}
                >
                  Eksik Kalan
                </span>

                <span
                  className={`
                    font-extrabold
                    ${
                      remainingPrice <= 0
                        ? "text-sm text-emerald-600 dark:text-emerald-400"
                        : "text-xl text-rose-500 dark:text-rose-400"
                    }
                  `}
                >
                  {remainingPrice <= 0
                    ? "Tamamlandı ✓"
                    : `₺${remainingPrice.toFixed(0)}`}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Summary;
