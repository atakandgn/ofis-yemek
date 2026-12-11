import React, { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  BellRing,
  ArrowUpRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  Settings2,
  ShoppingBag,
  Store,
  UserRoundCog,
  Users,
  X,
} from "lucide-react";
import AdminGuidedTour from "./AdminGuidedTour";
import { useThemeColor } from "../../context/ThemeColorContext";

export type AdminSection =
  | "overview"
  | "users"
  | "menu"
  | "notifications"
  | "settings"
  | "reports";

interface AdminShellProps {
  activeSection: AdminSection;
  onSectionChange: (section: AdminSection) => void;
  pendingCount: number;
  username: string;
  onOrders: () => void;
  onAccount: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  { id: "overview", label: "Genel Bakış", description: "Canlı operasyon", icon: LayoutDashboard },
  { id: "users", label: "Kullanıcılar", description: "Ekip ve yetkiler", icon: Users },
  { id: "menu", label: "Menü & Restoranlar", description: "Katalog yönetimi", icon: Store },
  { id: "notifications", label: "Bildirimler", description: "Duyuru ve otomasyon", icon: BellRing },
  { id: "settings", label: "Ayarlar", description: "Sipariş ve oyun", icon: Settings2 },
  { id: "reports", label: "Raporlar", description: "Geçmiş ve analiz", icon: BarChart3 },
];

const AdminShell: React.FC<AdminShellProps> = ({
  activeSection,
  onSectionChange,
  pendingCount,
  username,
  onOrders,
  onAccount,
  onLogout,
  children,
}) => {
  const { isChristmas } = useThemeColor();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const active = NAV_ITEMS.find((item) => item.id === activeSection)!;

  useEffect(() => {
    setMobileOpen(false);
  }, [activeSection]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", close);
    };
  }, [mobileOpen]);

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-950 text-white">
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-5">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500 text-xl shadow-lg shadow-indigo-950">🍽️</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-black tracking-tight">ETE Foody</p>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-indigo-300">Yönetim merkezi</p>
        </div>
        <button type="button" onClick={() => setMobileOpen(false)} className="ml-auto rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Menüyü kapat"><X className="h-5 w-5" /></button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Admin bölümleri">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const selected = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              data-tour={`nav-${item.id}`}
              onClick={() => onSectionChange(item.id)}
              aria-current={selected ? "page" : undefined}
              className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition ${selected ? "bg-indigo-500 text-white shadow-lg shadow-indigo-950/40" : "text-slate-400 hover:bg-white/[0.07] hover:text-white"}`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-white/15" : "bg-white/[0.05] group-hover:bg-white/10"}`}><Icon className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-black">{item.label}</span>
                <span className={`mt-0.5 block truncate text-[9px] font-semibold ${selected ? "text-indigo-100" : "text-slate-500"}`}>{item.description}</span>
              </span>
              {item.id === "users" && pendingCount > 0 && (
                <span className="flex min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-amber-950">{pendingCount > 99 ? "99+" : pendingCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-400/15 text-indigo-300"><UserRoundCog className="h-4 w-4" /></span>
          <div className="min-w-0"><p className="truncate text-xs font-black">{username}</p><p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Yönetici</p></div>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <button type="button" onClick={onOrders} className="flex items-center justify-center rounded-xl p-2.5 text-slate-400 hover:bg-white/10 hover:text-white" title="Siparişlere dön"><ShoppingBag className="h-4 w-4" /></button>
          <button type="button" onClick={onAccount} className="flex items-center justify-center rounded-xl p-2.5 text-slate-400 hover:bg-white/10 hover:text-white" title="Hesabım"><UserRoundCog className="h-4 w-4" /></button>
          <button type="button" onClick={onLogout} className="flex items-center justify-center rounded-xl p-2.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300" title="Çıkış yap"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-white ${isChristmas ? "xmas-page-background" : ""}`}>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-slate-900 lg:block print:hidden">{sidebar}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden print:hidden">
          <button type="button" aria-label="Menüyü kapat" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" />
          <aside className="absolute inset-y-0 left-0 w-[min(19rem,88vw)] shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-72 print:pl-0">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-900/90 print:hidden">
          <div className="flex h-20 items-center gap-4 px-4 sm:px-6 lg:px-8">
            <button type="button" onClick={() => setMobileOpen(true)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 lg:hidden" aria-label="Yönetim menüsünü aç"><Menu className="h-5 w-5" /></button>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-500">Admin paneli</p>
              <h1 className="truncate text-lg font-black tracking-tight sm:text-xl">{active.label}</h1>
            </div>
            <div className="flex shrink-0 items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1 shadow-inner dark:border-zinc-700 dark:bg-zinc-800/80">
              <button
                data-tour="tour-trigger"
                type="button"
                onClick={() => setTourOpen(true)}
                title="Admin panelini adım adım tanı"
                className="group flex h-10 items-center justify-center gap-2 rounded-xl px-2.5 text-xs font-black text-slate-600 transition-all hover:bg-white hover:text-indigo-600 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-indigo-300 sm:px-3"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 transition-transform group-hover:scale-105 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="hidden lg:inline">Panel Turu</span>
                <span className="sr-only lg:hidden">Panel Turu</span>
              </button>

              <button
                data-tour="orders-trigger"
                type="button"
                onClick={onOrders}
                title="Sipariş ekranına dön"
                className="group flex h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 text-xs font-black text-white shadow-md shadow-indigo-600/20 transition-all hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-600/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900 sm:px-3.5"
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="hidden md:inline">Sipariş Ekranı</span>
                <span className="sr-only md:hidden">Sipariş Ekranı</span>
                <ArrowUpRight className="hidden h-3.5 w-3.5 opacity-70 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 md:block" />
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1500px] p-4 sm:p-6 lg:p-8 print:max-w-none print:p-0">{children}</main>
      </div>
      <AdminGuidedTour open={tourOpen} onClose={() => setTourOpen(false)} onSectionChange={onSectionChange} />
    </div>
  );
};

export default AdminShell;
