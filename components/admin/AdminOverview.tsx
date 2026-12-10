import React, { useEffect, useState } from "react";
import { AlertCircle, Banknote, Clock3, RefreshCw, ShoppingBag, Store, Users } from "lucide-react";
import type { AdminDashboardData } from "../../types";
import { adminDashboardService } from "../../services/adminDashboardService";
import { ChangeBadge, DailyTrendChart, RankingBars, money } from "./AdminAnalytics";
import UnpaidList from "./UnpaidList";

const AdminOverview: React.FC<{ refreshKey?: number }> = ({ refreshKey = 0 }) => {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminDashboardService.getDashboard());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Genel bakış yüklenemedi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [refreshKey]);

  if (loading && !data) return <div className="grid animate-pulse gap-4 md:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="h-32 rounded-3xl bg-slate-200 dark:bg-zinc-800" />)}</div>;
  if (error && !data) return <div className="flex min-h-96 flex-col items-center justify-center rounded-3xl border border-rose-100 bg-white p-8 text-center dark:border-rose-950 dark:bg-zinc-900"><AlertCircle className="h-10 w-10 text-rose-500" /><h2 className="mt-4 font-black">Genel bakış yüklenemedi</h2><p className="mt-1 text-sm text-slate-500">{error}</p><button type="button" onClick={() => void load()} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-black text-white"><RefreshCw className="h-4 w-4" /> Tekrar dene</button></div>;
  if (!data) return null;

  const liveCards = [
    { label: "Onaylı kullanıcı", value: data.live.approvedUsers, detail: `${data.live.pendingUsers} onay bekliyor`, Icon: Users, tone: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 dark:text-indigo-300" },
    { label: "Aktif sipariş", value: data.live.activeOrders, detail: `${data.live.activeItems} ürün`, Icon: ShoppingBag, tone: "text-violet-600 bg-violet-50 dark:bg-violet-950/40 dark:text-violet-300" },
    { label: "Canlı sipariş toplamı", value: money(data.live.activeRevenue), detail: `${data.live.unpaidOrders} ödeme bekliyor`, Icon: Banknote, tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300" },
    { label: "Aktif restoran", value: data.live.activeRestaurant?.name ?? "—", detail: `${data.live.activeMenuItems} aktif ürün`, Icon: Store, tone: "text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300" },
  ];
  const periodCards = [
    { label: "Dönem cirosu", value: money(data.summary.revenue), change: data.comparison.revenue },
    { label: "Sipariş", value: data.summary.orderCount, change: data.comparison.orderCount },
    { label: "Ortalama sepet", value: money(data.summary.averageBasket), change: data.comparison.averageBasket },
    { label: "Ödeme oranı", value: `%${data.summary.paymentRate.toFixed(0)}`, change: data.comparison.paymentRate },
  ];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[2rem] border border-indigo-100 bg-white p-6 shadow-sm dark:border-indigo-950 dark:bg-zinc-900 sm:p-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-indigo-100/70 blur-3xl dark:bg-indigo-500/10" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><p className="text-[10px] font-black uppercase tracking-[0.22em] text-indigo-500">Operasyon özeti</p><h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 dark:text-white">Bugün Foody’de neler oluyor?</h2><p className="mt-2 text-sm font-medium text-slate-500 dark:text-zinc-400">Canlı siparişler ve son 30 günlük performans tek ekranda.</p></div>
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-600 shadow-sm hover:border-indigo-200 hover:text-indigo-600 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Yenile</button>
        </div>
      </section>

      <div data-tour="overview-live" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {liveCards.map(({ label, value, detail, Icon, tone }) => <article key={label} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"><span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${tone}`}><Icon className="h-5 w-5" /></span><p className="mt-4 truncate text-2xl font-black tracking-tight text-slate-950 dark:text-white" title={String(value)}>{value}</p><p className="mt-1 text-xs font-black text-slate-600 dark:text-zinc-300">{label}</p><p className="mt-1 text-[10px] font-semibold text-slate-400">{detail}</p></article>)}
      </div>

      {data.live.unpaidOrders > 0 && <div className="flex items-center gap-3 rounded-2xl border border-cyan-100 bg-cyan-50/70 px-4 py-3 text-cyan-800 dark:border-cyan-900/50 dark:bg-cyan-950/25 dark:text-cyan-200"><Clock3 className="h-5 w-5 shrink-0" /><p className="text-xs font-bold"><span className="font-black">{data.live.unpaidOrders} ödeme bekliyor.</span> Toplam bekleyen tutar {money(data.live.unpaidAmount)}.</p></div>}

      {data.live.unpaidOrders > 0 && <UnpaidList refreshKey={refreshKey} />}

      <section data-tour="overview-performance" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{data.range.from} — {data.range.to}</p><h3 className="mt-1 text-lg font-black">Dönem performansı</h3></div><p className="text-[10px] font-bold text-slate-400">Önceki {data.range.days} gün ile karşılaştırma</p></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{periodCards.map((card) => <div key={card.label} className="rounded-2xl bg-slate-50 p-4 dark:bg-zinc-800/70"><div className="flex items-start justify-between gap-2"><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{card.label}</p><ChangeBadge value={card.change} /></div><p className="mt-3 text-xl font-black">{card.value}</p></div>)}</div>
        <DailyTrendChart daily={data.daily} />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <RankingBars title="En çok tercih edilen ürünler" emptyText="Bu dönemde ürün verisi yok" items={data.topProducts.map((item) => ({ label: item.name, value: item.quantity, detail: `${item.quantity} adet · ${money(item.revenue)}` }))} />
        <RankingBars title="En aktif kullanıcılar" emptyText="Bu dönemde kullanıcı verisi yok" items={data.topUsers.map((item) => ({ label: item.username, value: item.spent, detail: `${item.orders} sipariş · ${money(item.spent)}` }))} />
      </div>
    </div>
  );
};

export default AdminOverview;
