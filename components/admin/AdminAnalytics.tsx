import React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { AdminDashboardData } from "../../types";

export const money = (value: number) =>
  `₺${value.toLocaleString("tr-TR", { maximumFractionDigits: 0 })}`;

export const ChangeBadge: React.FC<{ value: number | null }> = ({ value }) => {
  if (value === null) return <span className="text-[10px] font-bold text-slate-400">Yeni veri</span>;
  const positive = value > 0;
  const negative = value < 0;
  const Icon = positive ? ArrowUpRight : negative ? ArrowDownRight : Minus;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[9px] font-black ${positive ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-300" : negative ? "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-300" : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400"}`}>
      <Icon className="h-3 w-3" /> %{Math.abs(value).toFixed(1)}
    </span>
  );
};

export const DailyTrendChart: React.FC<{
  daily: AdminDashboardData["daily"];
  metric?: "revenue" | "orders";
}> = ({ daily, metric = "revenue" }) => {
  const values = daily.map((item) => item[metric]);
  const max = Math.max(1, ...values);
  const points = values
    .map((value, index) => {
      const x = values.length <= 1 ? 0 : (index / (values.length - 1)) * 100;
      const y = 38 - (value / max) * 34;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <div className="mt-4">
      <svg viewBox="0 0 100 42" role="img" aria-label={metric === "revenue" ? "Günlük ciro grafiği" : "Günlük sipariş grafiği"} className="h-48 w-full overflow-visible">
        {[4, 15, 26, 38].map((y) => <line key={y} x1="0" y1={y} x2="100" y2={y} className="stroke-slate-200 dark:stroke-zinc-800" strokeWidth="0.35" />)}
        {points && <polyline points={points} fill="none" className="stroke-indigo-500" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}
        {values.map((value, index) => {
          if (values.length > 45 && index % Math.ceil(values.length / 30) !== 0 && index !== values.length - 1) return null;
          const x = values.length <= 1 ? 0 : (index / (values.length - 1)) * 100;
          const y = 38 - (value / max) * 34;
          return <circle key={`${daily[index].date}-${metric}`} cx={x} cy={y} r="1" className="fill-white stroke-indigo-500 dark:fill-zinc-900" strokeWidth="0.7"><title>{daily[index].date}: {metric === "revenue" ? money(value) : `${value} sipariş`}</title></circle>;
        })}
      </svg>
      <div className="flex justify-between text-[9px] font-bold text-slate-400"><span>{daily[0]?.date ?? "—"}</span><span>{daily[daily.length - 1]?.date ?? "—"}</span></div>
    </div>
  );
};

export const RankingBars: React.FC<{
  title: string;
  items: Array<{ label: string; value: number; detail: string }>;
  emptyText: string;
}> = ({ title, items, emptyText }) => {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="text-sm font-black text-slate-900 dark:text-white">{title}</h3>
      {items.length === 0 ? (
        <p className="py-12 text-center text-xs font-semibold text-slate-400">{emptyText}</p>
      ) : (
        <div className="mt-5 space-y-4">
          {items.map((item, index) => (
            <div key={item.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs"><span className="min-w-0 truncate font-black text-slate-700 dark:text-zinc-200"><span className="mr-2 text-slate-300 dark:text-zinc-600">{index + 1}</span>{item.label}</span><span className="shrink-0 font-bold text-slate-400">{item.detail}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-400" style={{ width: `${Math.max(4, (item.value / max) * 100)}%` }} /></div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
