import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Sparkles, X } from "lucide-react";
import { toast } from "react-toastify";
import type { PersonalOrderHistoryEntry } from "../types";
import { useAuth } from "../context/AuthContext";
import {
  availablePeriods,
  buildWrapped,
  periodKey,
  periodLabel,
  wrappedShareText,
  type WrappedPeriod,
} from "../utils/foodyWrapped";

interface FoodyWrappedProps {
  history: PersonalOrderHistoryEntry[];
  initialPeriod?: WrappedPeriod;
  onClose: () => void;
}

const money = (value: number) => `₺${value.toLocaleString("tr-TR")}`;

/** Kişiye özel aylık/yıllık sipariş özeti kartı. */
const FoodyWrapped: React.FC<FoodyWrappedProps> = ({ history, initialPeriod, onClose }) => {
  const { user } = useAuth();
  const periods = useMemo(() => availablePeriods(history), [history]);
  const [selectedKey, setSelectedKey] = useState(() =>
    periodKey(initialPeriod ?? periods[0] ?? { kind: "year", year: new Date().getFullYear() }),
  );
  const period =
    periods.find((p) => periodKey(p) === selectedKey) ??
    initialPeriod ??
    periods[0] ?? { kind: "year" as const, year: new Date().getFullYear() };
  const summary = useMemo(() => buildWrapped(history, period), [history, period]);
  const displayName = user ? `${user.name} ${user.surname}`.trim() || user.username : "";

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(wrappedShareText(summary, period, displayName));
      toast.success("Özet panoya kopyalandı");
    } catch {
      toast.error("Panoya kopyalanamadı");
    }
  };

  const stats: Array<{ label: string; value: string; hint?: string }> = [
    { label: "Sipariş", value: String(summary.orderCount) },
    { label: "Toplam harcama", value: money(summary.totalSpent) },
    { label: "Ürün", value: String(summary.totalItems) },
    { label: "Ayran", value: `${summary.ayranCount} 🥛` },
  ];

  // Portal: üst öğelerdeki transform/overflow, fixed konumlandırmayı bozmasın.
  return createPortal(
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="wrapped-title">
      <button
        type="button"
        aria-label="Foody Wrapped'i kapat"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-backdrop-fade"
      />
      <section className="relative z-10 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[2rem] bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-1 shadow-2xl animate-scale-in">
        <div className="rounded-[1.8rem] bg-slate-950/25 p-6 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.25em] text-white/70">
                <Sparkles className="h-3.5 w-3.5" /> Foody Wrapped
              </p>
              <h2 id="wrapped-title" className="mt-1 text-2xl font-black">
                {periodLabel(period)}
              </h2>
              {displayName && <p className="mt-0.5 text-sm font-semibold text-white/75">{displayName}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="rounded-xl bg-white/10 p-2 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {periods.length > 1 && (
            <label className="mt-4 block">
              <span className="sr-only">Dönem</span>
              <select
                value={selectedKey}
                onChange={(event) => setSelectedKey(event.target.value)}
                className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm font-bold text-white outline-none focus:border-white/60 [&>option]:text-slate-900"
              >
                {periods.map((p) => (
                  <option key={periodKey(p)} value={periodKey(p)}>
                    {p.kind === "year" ? `${p.year} · Bütün yıl` : periodLabel(p)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {summary.orderCount === 0 ? (
            <p className="mt-8 mb-4 text-center text-sm font-semibold text-white/80">
              Bu dönemde arşivlenmiş siparişin yok.
            </p>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {stats.map((stat) => (
                  <div key={stat.label} className="rounded-2xl bg-white/10 p-4">
                    <p className="text-2xl font-black leading-none">{stat.value}</p>
                    <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-white/65">{stat.label}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 space-y-3">
                {summary.favoriteItem && (
                  <div className="rounded-2xl bg-white p-4 text-slate-900">
                    <p className="text-[10px] font-black uppercase tracking-wider text-violet-500">Favorin</p>
                    <p className="mt-1 text-xl font-black">{summary.favoriteItem.name}</p>
                    <p className="text-xs font-semibold text-slate-500">{summary.favoriteItem.count} kez</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  {summary.topRestaurant && (
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">En sık</p>
                      <p className="mt-1 truncate text-sm font-black" title={summary.topRestaurant.name}>{summary.topRestaurant.name}</p>
                    </div>
                  )}
                  <div className="rounded-2xl bg-white/10 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">En büyük sipariş</p>
                    <p className="mt-1 text-sm font-black">{money(summary.biggestOrder)}</p>
                  </div>
                </div>
                {user?.equippedBadge && (
                  <p className="text-center text-xs font-bold text-white/80">
                    {user.equippedBadge.emoji} {user.equippedBadge.name} rozetiyle
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => void copy()}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-black text-violet-700 shadow-lg hover:bg-violet-50"
              >
                <Copy className="h-4 w-4" /> Panoya kopyala
              </button>
            </>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
};

export default FoodyWrapped;
