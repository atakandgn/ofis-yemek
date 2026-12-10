import { CalendarClock } from "lucide-react";
import React, { useState, useEffect } from "react";
import confetti from "canvas-confetti";
import { themedConfettiColors } from "../utils/themedConfetti";

// Ayın son iş gününü hesapla
const getLastWeekdayOfMonth = (year: number, month: number): Date => {
  const lastDay = new Date(year, month + 1, 0);
  while (lastDay.getDay() === 0 || lastDay.getDay() === 6) {
    lastDay.setDate(lastDay.getDate() - 1);
  }
  return lastDay;
};

// Bir sonraki sipariş gününü bul
const getNextOrderDay = (): Date => {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();

  let orderDay = getLastWeekdayOfMonth(year, month);

  // Eğer bu ayın son iş günü geçtiyse, gelecek ayın son iş gününü al
  // Sadece tarih karşılaştırması yap (saat farkından etkilenmesin)
  const todayMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  if (todayMidnight > orderDay) {
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
    orderDay = getLastWeekdayOfMonth(year, month);
  }

  return orderDay;
};

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isToday: boolean;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

const CountdownTimer: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isToday: false,
  });

  const [orderDay, setOrderDay] = useState<Date>(getNextOrderDay());
  const [progress, setProgress] = useState<number>(0);

  // Zaman sayacı (Öncekiyle aynı)
  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date();
      const target = getNextOrderDay();

      setOrderDay((prev) =>
        prev.getTime() === target.getTime() ? prev : target,
      );

      const isToday =
        now.getDate() === target.getDate() &&
        now.getMonth() === target.getMonth() &&
        now.getFullYear() === target.getFullYear();

      if (isToday) {
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          isToday: true,
        });
        setProgress(1);
        return;
      }

      const targetStart = new Date(target);
      targetStart.setHours(0, 0, 0, 0);

      const diff = targetStart.getTime() - now.getTime();

      if (diff > 0) {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor(
          (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
        );
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);

        setTimeLeft({ days, hours, minutes, seconds, isToday: false });
      } else {
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          isToday: false,
        });
      }

      // Progress: ayın 1'inden targetStart'a kadar ne kadar yaklaşmışız?
      const startOfMonth = new Date(target.getFullYear(), target.getMonth(), 1);
      startOfMonth.setHours(0, 0, 0, 0);

      const total = targetStart.getTime() - startOfMonth.getTime();
      const passed = now.getTime() - startOfMonth.getTime();
      setProgress(clamp01(total > 0 ? passed / total : 0));
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(timer);
  }, []);

  // --- CANVAS CONFETTI (5 SANİYELİK ŞÖLEN VE SESSION KONTROLÜ) ---
  useEffect(() => {
    if (!timeLeft.isToday) return; // Bugün değilse zaten çalışma

    // SessionStorage kontrolü: Bu oturumda animasyon zaten gösterildi mi?
    const hasSeenConfetti = sessionStorage.getItem("orderDayConfetti");
    if (hasSeenConfetti) return;

    let animationFrameId: number;
    const duration = 5 * 1000; // 5 saniye
    const animationEnd = Date.now() + duration;

    // Kullanıcı sayfayı 5 saniye dolmadan yenilerse diye bayrağı hemen dikiyoruz
    sessionStorage.setItem("orderDayConfetti", "true");

    // Çözünürlüğü yüksek tutmak için buradaki scalar'ı 3 yapıyoruz
    const moneyBill = confetti.shapeFromText({ text: "💸", scalar: 3 });
    const coin = confetti.shapeFromText({ text: "💰", scalar: 3 });
    const colors = themedConfettiColors(["#10b981", "#0ea5e9", "#fbbf24", "#f43f5e"]);

    const frame = () => {
      // --- SOL TARAFTAN FIRLATILANLAR ---
      confetti({
        particleCount: 2,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: colors,
        shapes: ["circle", "square"],
        zIndex: 200,
      });

      confetti({
        particleCount: 1,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        shapes: [moneyBill, coin],
        scalar: 2.5, // EKRANDAKİ BOYUT: Orta büyüklük için ideal değer (2.5)
        zIndex: 210,
      });

      // --- SAĞ TARAFTAN FIRLATILANLAR ---
      confetti({
        particleCount: 2,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: colors,
        shapes: ["circle", "square"],
        zIndex: 200,
      });

      confetti({
        particleCount: 1,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        shapes: [moneyBill, coin],
        scalar: 2.5, // EKRANDAKİ BOYUT: Orta büyüklük için ideal değer (2.5)
        zIndex: 210,
      });

      // Kalan süreyi kontrol et
      if (Date.now() < animationEnd) {
        // 5 saniye dolmadıysa devam et
        animationFrameId = requestAnimationFrame(frame);
      }
    };

    frame(); // Animasyonu başlat

    // Component unmount olursa (veya gün değişirse) asılı kalanları temizle
    return () => {
      cancelAnimationFrame(animationFrameId);
      confetti.reset();
    };
  }, [timeLeft.isToday]);
  // --------------------------------------------------------

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString("tr-TR", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const pad2 = (n: number) => String(n).padStart(2, "0");

  // ====== TODAY UI ======
  if (timeLeft.isToday) {
    return (
      <div className="relative">
        <div className="rounded-3xl p-[1px] bg-gradient-to-r from-emerald-500/40 via-sky-500/30 to-purple-500/40 shadow-lg shadow-black/5 dark:shadow-black/30">
          <div className="relative overflow-hidden rounded-3xl bg-white/80 dark:bg-zinc-900/70 backdrop-blur-xl border border-white/50 dark:border-white/10 p-6">
            <div className="absolute -top-24 -right-24 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl" />
            <div className="absolute -bottom-24 -left-24 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl" />

            <div className="relative flex items-start gap-4">
              <div className="grid place-items-center w-14 h-14 rounded-2xl bg-emerald-500/10 dark:bg-emerald-400/10 border border-emerald-500/15">
                <span className="text-3xl animate-bounce">🎉</span>
              </div>

              <div className="flex-1">
                <h2 className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
                  Bugün Sipariş Günü!
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-zinc-300/80">
                  Siparişlerinizi vermeyi unutmayın. Gün içinde ihtiyaç olursa
                  stok/planı güncelleyin.
                </p>

                <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-600/10 dark:bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-200 border border-emerald-500/15">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Aktif gün
                </div>
              </div>

              <div className="hidden md:block text-right">
                <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Sipariş tarihi
                </div>
                <div className="mt-1 text-sm font-bold text-slate-800 dark:text-white">
                  {formatDate(orderDay)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ====== NORMAL UI ======
  return (
    <div className="relative">
      <div className="rounded-3xl p-[1px] bg-gradient-to-r from-slate-200 via-slate-300/40 to-slate-200 dark:from-white/10 dark:via-white/5 dark:to-white/10 shadow-lg shadow-black/5 dark:shadow-black/30">
        <div className="relative overflow-hidden rounded-3xl bg-white/80 dark:bg-zinc-900/70 backdrop-blur-xl border border-white/50 dark:border-white/10 p-6">
          <div className="absolute -top-28 -right-24 h-64 w-64 rounded-full bg-indigo-400/10 blur-3xl" />
          <div className="absolute -bottom-28 -left-24 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />

          <div className="relative flex flex-col gap-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="grid place-items-center w-12 h-12 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-900/10 dark:border-white/10">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <CalendarClock className="h-6 w-6" />
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                    Sonraki Sipariş Günü
                  </div>
                  <div className="mt-1 text-lg md:text-xl font-extrabold text-slate-900 dark:text-white">
                    {formatDate(orderDay)}
                  </div>
                </div>
              </div>

              <div className="hidden md:flex flex-col items-end">
                <div className="inline-flex items-center gap-2 rounded-full bg-slate-900/5 dark:bg-white/5 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-zinc-200 border border-slate-900/10 dark:border-white/10">
                  <span className="h-2 w-2 rounded-full bg-sky-500 animate-pulse" />
                  Canlı geri sayım
                </div>
              </div>
            </div>

            {/* Countdown blocks */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { value: timeLeft.days, label: "Gün" },
                { value: timeLeft.hours, label: "Saat" },
                { value: timeLeft.minutes, label: "Dakika" },
                { value: timeLeft.seconds, label: "Saniye" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="relative rounded-2xl bg-white/70 dark:bg-zinc-800/60 border border-slate-200/70 dark:border-white/10 p-4 shadow-sm"
                >
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-white/60 to-transparent dark:from-white/5 pointer-events-none" />
                  <div className="relative">
                    <div className="text-3xl md:text-4xl font-extrabold tabular-nums text-slate-900 dark:text-white leading-none">
                      {pad2(item.value)}
                    </div>
                    <div className="mt-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      {item.label}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Progress */}
            <div className="rounded-2xl bg-white/60 dark:bg-zinc-800/40 border border-slate-200/70 dark:border-white/10 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold text-slate-700 dark:text-zinc-200">
                  Ayın son iş gününe ilerleme...
                </div>
                <div className="text-xs font-bold text-slate-500 dark:text-zinc-400 tabular-nums">
                  {Math.round(progress * 100)}%
                </div>
              </div>

              <div className="mt-3 h-2 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500/80 via-sky-500/80 to-indigo-500/80 transition-[width] duration-300"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>

              <div className="mt-3 text-xs text-slate-600 dark:text-zinc-300/70">
                Kalan süre:{" "}
                <span className="font-semibold text-slate-800 dark:text-white tabular-nums">
                  {timeLeft.days}g {pad2(timeLeft.hours)}:
                  {pad2(timeLeft.minutes)}:{pad2(timeLeft.seconds)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CountdownTimer;
