import React, { useMemo } from "react";
import { Order, MenuItem } from "../types";
import { MENU_OPTIONS } from "../constants";

interface SummaryProps {
  orders: Order[];
  menu?: MenuItem[];
}

const Summary: React.FC<SummaryProps> = ({ orders, menu = [] }) => {
  // Menü öğelerini al
  const menuItems = useMemo(() => {
    if (menu && menu.length > 0) {
      return menu;
    }
    return MENU_OPTIONS.map((name, index) => ({
      id: index,
      name,
      price: 0,
      active: true,
    }));
  }, [menu]);

  const allMenuNames = menuItems.map((m) => m.name);

  const totals = allMenuNames.reduce(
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

  const grandTotal: number = (Object.values(totals) as number[]).reduce(
    (sum, count) => sum + count,
    0,
  );

  // Toplam fiyat hesapla
  const totalPrice = useMemo(() => {
    let total = 0;
    orders.forEach((order) => {
      order.choices.forEach((choice) => {
        const menuItem = menuItems.find((m) => m.name === choice.item);
        if (menuItem) {
          total += menuItem.price * choice.quantity;
        }
      });
    });
    return total;
  }, [orders, menuItems]);

  // Ödenen ve eksik tutar
  const paidPrice = useMemo(() => {
    let total = 0;
    orders.forEach((order) => {
      if (order.isPaid) {
        order.choices.forEach((choice) => {
          const menuItem = menuItems.find((m) => m.name === choice.item);
          if (menuItem) {
            total += menuItem.price * choice.quantity;
          }
        });
      }
    });
    return total;
  }, [orders, menuItems]);

  const remainingPrice = totalPrice - paidPrice;

  const getItemPrice = (itemName: string): number => {
    const menuItem = menuItems.find((m) => m.name === itemName);
    return menuItem?.price || 0;
  };

  return (
    <div className="bg-white dark:bg-zinc-800 p-8 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-zinc-700 overflow-hidden relative transition-colors duration-300">
      <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-6 flex items-center gap-2 relative MT-">
        <span className="w-2 h-6 bg-violet-500 rounded-full"></span>
        Sipariş Özeti
      </h2>

      <div className="space-y-4 relative">
        {allMenuNames.map((option) => {
          const price = getItemPrice(option);
          const itemTotal = totals[option] * price;

          return (
            <div
              key={option}
              className="flex justify-between items-center group"
            >
              <div className="flex-1">
                <span className="text-slate-500 dark:text-slate-400 font-medium capitalize group-hover:text-slate-800 dark:group-hover:text-slate-200 transition-colors">
                  {option}
                </span>
                {price > 0 && (
                  <span className="text-xs text-slate-400 dark:text-zinc-500 ml-2">
                    (₺{price})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {price > 0 && totals[option] > 0 && (
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    ₺{itemTotal}
                  </span>
                )}
                <div
                  className={`h-[1px] w-8 transition-all ${totals[option] > 0 ? "bg-indigo-100 dark:bg-indigo-900/30" : "bg-transparent"}`}
                ></div>
                <span
                  className={`min-w-[40px] text-center font-extrabold px-3 py-1.5 rounded-xl transition-all ${
                    totals[option] > 0
                      ? "bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-md dark:shadow-none scale-105"
                      : "bg-slate-50 dark:bg-zinc-700 text-slate-300 dark:text-zinc-400"
                  }`}
                >
                  {totals[option]}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-700 relative transition-colors">
        <div className="flex justify-between items-end mb-4">
          <div>
            <p className="text-[10px] uppercase font-black text-slate-400 dark:text-slate-600 tracking-widest mb-1">
              Genel Toplam
            </p>
            <span className="text-slate-800 dark:text-slate-200 font-bold text-lg">
              Toplam Ürün
            </span>
          </div>
          <div className="text-right">
            <span className="text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600">
              {grandTotal}
            </span>
          </div>
        </div>

        {/* Toplam Fiyat */}
        {totalPrice > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between items-center p-4 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                Toplam Tutar
              </span>
              <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                ₺{totalPrice.toFixed(0)}
              </span>
            </div>

            {/* Ödenen / Eksik */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
                <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-500 uppercase tracking-wider mb-0.5">Ödenen Tutar</span>
                <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">₺{paidPrice.toFixed(0)}</span>
              </div>
              <div className={`flex flex-col p-3 rounded-xl border ${
                remainingPrice <= 0
                  ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-900/30"
                  : "bg-rose-50 dark:bg-rose-900/20 border-rose-100 dark:border-rose-900/30"
              }`}>
                <span className={`text-[10px] font-black uppercase tracking-wider mb-0.5 ${
                  remainingPrice <= 0 ? "text-emerald-600 dark:text-emerald-500" : "text-rose-500 dark:text-rose-400"
                }`}>Eksik Kalan</span>
                <span className={`font-extrabold ${
                  remainingPrice <= 0
                    ? "text-sm text-emerald-600 dark:text-emerald-400"
                    : "text-xl text-rose-500 dark:text-rose-400"
                }`}>{remainingPrice <= 0 ? "Tamamlandı ✓" : `₺${remainingPrice.toFixed(0)}`}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Summary;
