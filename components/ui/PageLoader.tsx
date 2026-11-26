import React from "react";
import { UtensilsCrossed } from "lucide-react";

interface PageLoaderProps {
  /** Ekranda ve ekran okuyucuda görünen durum metni. */
  label?: string;
  /** false: bir kartın/bölümün içinde, tam ekran olmadan gösterir. */
  fullScreen?: boolean;
}

/**
 * Lazy yüklenen sayfalar ve oturum kontrolü sırasında gösterilen yükleme ekranı.
 * Renkler `indigo`/`violet` sınıflarından gelir; bunlar kullanıcının seçtiği tema rengini izler.
 */
const PageLoader: React.FC<PageLoaderProps> = ({ label = "Sayfa hazırlanıyor", fullScreen = true }) => (
  <div
    role="status"
    aria-live="polite"
    aria-busy="true"
    className={`relative isolate flex items-center justify-center overflow-hidden bg-slate-50 px-6 py-12 dark:bg-zinc-900 ${
      fullScreen ? "min-h-screen" : "min-h-[320px] rounded-2xl"
    }`}
  >
    <span className="sr-only">{label}…</span>

    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="page-loader-glow absolute left-1/2 top-[38%] h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-violet-500/10 blur-3xl" />
      <div className="absolute -left-20 top-10 h-60 w-60 rounded-full bg-indigo-500/10 blur-3xl" />
    </div>

    <div className="flex w-full max-w-sm flex-col items-center text-center">
      <div aria-hidden="true" className="relative grid h-28 w-28 place-items-center">
        <span className="page-loader-ring absolute inset-1 rounded-full border-2 border-indigo-500/30" />
        <span className="absolute inset-0 rounded-full border border-slate-200 dark:border-zinc-700/70" />
        <span className="page-loader-orbit absolute inset-0">
          <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-violet-500" />
        </span>
        <div className="page-loader-badge grid h-[4.5rem] w-[4.5rem] place-items-center rounded-[1.4rem] bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-xl shadow-indigo-500/30">
          <UtensilsCrossed className="h-8 w-8" strokeWidth={2.2} />
        </div>
      </div>

      <p className="mt-7 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-slate-500 backdrop-blur-md dark:border-zinc-700/70 dark:bg-zinc-800/60 dark:text-zinc-400">
        <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
        ETE • Foody Office
      </p>
      <p aria-hidden="true" className="mt-3 text-lg font-black tracking-tight text-slate-800 dark:text-zinc-100">
        {label}
        <span className="page-loader-dots">...</span>
      </p>

      <div aria-hidden="true" className="mt-8 w-full space-y-3">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 shadow-sm backdrop-blur-sm dark:border-zinc-700/60 dark:bg-zinc-800/70"
            style={{ opacity: 1 - row * 0.22 }}
          >
            <div className="page-loader-shimmer h-10 w-10 shrink-0 rounded-xl bg-slate-200/80 dark:bg-zinc-700/70" />
            <div className="flex-1 space-y-2">
              <div
                className="page-loader-shimmer h-2.5 rounded-full bg-slate-200/80 dark:bg-zinc-700/70"
                style={{ width: `${82 - row * 14}%`, animationDelay: `${row * 0.15}s` }}
              />
              <div
                className="page-loader-shimmer h-2 rounded-full bg-slate-200/60 dark:bg-zinc-700/50"
                style={{ width: `${55 - row * 8}%`, animationDelay: `${row * 0.15 + 0.1}s` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export default PageLoader;
