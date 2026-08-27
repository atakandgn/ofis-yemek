import React, { useEffect, useState } from "react";
import { AreaChart, BarChart3, CalendarDays, Download, FileText, LineChart, Printer, RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import type { AdminDashboardData } from "../../types";
import { adminDashboardService } from "../../services/adminDashboardService";
import { ChangeBadge, DailyTrendChart, RankingBars, money, type TrendChartType } from "./AdminAnalytics";

function preset(days: number) {
  const to = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const from = new Date(`${to}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - days + 1);
  return { from: from.toISOString().slice(0, 10), to };
}

const AdminReports: React.FC<{ refreshKey?: number }> = ({ refreshKey = 0 }) => {
  const initial = preset(30);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [trendChartType, setTrendChartType] = useState<TrendChartType>("line");

  const load = async (nextFrom = from, nextTo = to) => {
    setLoading(true);
    setError("");
    try {
      setData(await adminDashboardService.getDashboard(nextFrom, nextTo));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Rapor yüklenemedi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [refreshKey]);

  const choosePreset = (days: number) => {
    const next = preset(days);
    setFrom(next.from);
    setTo(next.to);
    void load(next.from, next.to);
  };

  const download = async () => {
    setExporting(true);
    try {
      await adminDashboardService.downloadCsv(from, to);
      toast.success("CSV raporu indirildi");
    } catch (downloadError) {
      toast.error(downloadError instanceof Error ? downloadError.message : "CSV indirilemedi");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 print:space-y-4">
      <section data-tour="reports-filters" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500">Analiz ve arşiv</p><h2 className="mt-1 text-xl font-black tracking-tight">Sipariş performans raporu</h2><p className="mt-1 text-xs font-medium text-slate-500 dark:text-zinc-400">Dönemleri karşılaştır, detayları incele ve raporu dışa aktar.</p></div>
          <div className="flex flex-wrap gap-2 print:hidden">
            {[7, 30, 90].map((days) => <button key={days} type="button" onClick={() => choosePreset(days)} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-indigo-950/40">Son {days} gün</button>)}
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-slate-50 p-3 dark:bg-zinc-800/70 sm:flex-row sm:items-end print:hidden">
          <label className="flex-1"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-400">Başlangıç</span><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900" /></label>
          <label className="flex-1"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-400">Bitiş</span><input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900" /></label>
          <button type="button" onClick={() => void load()} disabled={loading || !from || !to} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-black text-white hover:bg-indigo-700 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Uygula</button>
          <button type="button" onClick={() => void download()} disabled={exporting || !data} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-600 hover:border-emerald-300 hover:text-emerald-600 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"><Download className="h-4 w-4" /> CSV</button>
          <button type="button" onClick={() => window.print()} disabled={!data} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-600 hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"><Printer className="h-4 w-4" /> Yazdır / PDF</button>
        </div>
      </section>

      {error && <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm font-bold text-rose-600 dark:border-rose-950 dark:bg-rose-950/25 dark:text-rose-300">{error}</div>}
      {loading && !data ? (
        <div className="grid animate-pulse gap-4 md:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="h-28 rounded-3xl bg-slate-200 dark:bg-zinc-800" />)}</div>
      ) : data && (
        <div className={loading ? "pointer-events-none opacity-60" : ""}>
          <div className="mb-6 hidden print:block"><h1 className="text-2xl font-black">ETE Foody Sipariş Raporu</h1><p className="text-sm">{data.range.from} — {data.range.to}</p></div>
          <div data-tour="reports-summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[
              ["Ciro", money(data.summary.revenue), data.comparison.revenue],
              ["Sipariş", data.summary.orderCount, data.comparison.orderCount],
              ["Ürün", data.summary.totalItems, data.comparison.totalItems],
              ["Ortalama sepet", money(data.summary.averageBasket), data.comparison.averageBasket],
              ["Ödeme oranı", `%${data.summary.paymentRate.toFixed(1)}`, data.comparison.paymentRate],
            ].map(([label, value, delta]) => <article key={String(label)} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 print:break-inside-avoid"><div className="flex items-start justify-between gap-2"><p className="text-[9px] font-black uppercase tracking-wider text-slate-400">{label}</p><ChangeBadge value={delta as number | null} /></div><p className="mt-3 text-xl font-black">{value}</p></article>)}
          </div>

          <section data-tour="reports-analytics" className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 print:break-inside-avoid">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-indigo-500" />
                <div><h3 className="text-sm font-black">Günlük ciro trendi</h3><p className="text-[10px] font-semibold text-slate-400">{data.range.days} günlük dönem</p></div>
              </div>
              <div className="flex w-fit items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-zinc-700 dark:bg-zinc-800 print:hidden" role="group" aria-label="Grafik görünümü">
                {([
                  { id: "line", label: "Çizgi", Icon: LineChart },
                  { id: "bar", label: "Sütun", Icon: BarChart3 },
                  { id: "area", label: "Alan", Icon: AreaChart },
                ] as const).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTrendChartType(id)}
                    aria-pressed={trendChartType === id}
                    title={`${label} grafiği`}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[10px] font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${trendChartType === id ? "bg-white text-indigo-600 shadow-sm dark:bg-zinc-700 dark:text-indigo-300" : "text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>
            </div>
            <DailyTrendChart daily={data.daily} chartType={trendChartType} />
          </section>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <RankingBars title="Popüler ürünler" emptyText="Ürün verisi yok" items={data.topProducts.map((item) => ({ label: item.name, value: item.quantity, detail: `${item.quantity} adet` }))} />
            <RankingBars title="En aktif kullanıcılar" emptyText="Kullanıcı verisi yok" items={data.topUsers.map((item) => ({ label: item.username, value: item.spent, detail: money(item.spent) }))} />
            <RankingBars title="Restoran performansı" emptyText="Restoran snapshot verisi yok" items={data.restaurants.map((item) => ({ label: item.name, value: item.revenue, detail: `${item.orders} sipariş` }))} />
          </div>

          <section data-tour="reports-history" className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2"><FileText className="h-5 w-5 text-indigo-500" /><div><h3 className="text-sm font-black">Sipariş geçmişi</h3><p className="text-[10px] font-semibold text-slate-400">Seçili dönemdeki {data.recentArchives.length} arşiv</p></div></div>
            {data.recentArchives.length === 0 ? <p className="py-14 text-center text-xs font-semibold text-slate-400">Bu tarih aralığında arşivlenmiş sipariş yok.</p> : <div className="mt-5 space-y-3">{data.recentArchives.map((archive) => <details key={archive.id} className="group rounded-2xl border border-slate-200 bg-slate-50/60 open:bg-white dark:border-zinc-800 dark:bg-zinc-800/40 dark:open:bg-zinc-900 print:break-inside-avoid"><summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-sm font-black">{new Date(archive.date).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" })}</p><p className="mt-1 text-[10px] font-bold text-slate-400">{archive.restaurantName ?? "Restoran bilgisi yok"} · {archive.orders.length} kişi · {archive.totalItems} ürün</p></div><span className="font-black text-emerald-600 dark:text-emerald-300">{money(archive.totalAmount)}</span></summary><div className="border-t border-slate-200 px-4 py-2 dark:border-zinc-800">{archive.orders.map((order) => <div key={`${archive.id}-${order.userId}`} className="flex flex-col justify-between gap-1 border-b border-slate-100 py-3 last:border-0 dark:border-zinc-800 sm:flex-row sm:items-center"><div><p className="text-xs font-black">{order.name}</p><p className="mt-0.5 text-[10px] text-slate-500 dark:text-zinc-400">{order.choices.map((choice) => `${choice.quantity}x ${choice.item}`).join(", ")}</p></div><div className="flex items-center gap-2"><span className={`rounded-full px-2 py-1 text-[9px] font-black ${order.isPaid ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-300" : "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/30 dark:text-cyan-300"}`}>{order.isPaid ? "Ödendi" : "Bekliyor"}</span><span className="text-xs font-black">{money(order.totalPrice)}</span></div></div>)}</div></details>)}</div>}
          </section>
        </div>
      )}
    </div>
  );
};

export default AdminReports;
