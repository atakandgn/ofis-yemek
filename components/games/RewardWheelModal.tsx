import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import confetti from "canvas-confetti";
import { Check, Clock3, Copy, Gamepad2, Gift, Loader2, LockKeyhole, Sparkles, X } from "lucide-react";
import { gameScoreService } from "../../services/gameScoreService";
import type { GameRewardSpinResponse, GameRewardStatus, MiniGameId } from "../../types";

interface RewardWheelModalProps {
  status: GameRewardStatus;
  gamesEnabled: boolean;
  onStatusChange: (status: GameRewardStatus) => void;
  onPlayGames: () => void;
  onClose: () => void;
}

const GAME_SOUND_STORAGE_KEY = "ete-game-sound-enabled";
const SEGMENTS = ["PAS", "%10", "PAS", "%50", "PAS", "%100", "PAS", "%10"];
const SEGMENT_COLORS = ["#312e81", "#059669", "#6d28d9", "#e11d48", "#4338ca", "#f59e0b", "#7e22ce", "#0d9488"];
const TARGET_INDEX: Record<0 | 10 | 50, number> = { 0: 0, 10: 1, 50: 3 };
const GAME_DETAILS: Record<MiniGameId, { name: string; emoji: string; color: string }> = {
  hunger: { name: "Açlık Canavarı", emoji: "👹", color: "from-rose-500 to-orange-500" },
  memory: { name: "Hafıza Tepsisi", emoji: "🧠", color: "from-violet-500 to-indigo-500" },
  tower: { name: "Döner Kulesi", emoji: "🥙", color: "from-amber-400 to-orange-500" },
};

const RewardWheelModal: React.FC<RewardWheelModalProps> = ({ status, gamesEnabled, onStatusChange, onPlayGames, onClose }) => {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [activeLight, setActiveLight] = useState(0);
  const [result, setResult] = useState<GameRewardSpinResponse | null>(null);
  const [error, setError] = useState("");
  const timerRefs = useRef<number[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const labels = useMemo(() => SEGMENTS.map((label, index) => ({ label, angle: index * 45 + 22.5 })), []);

  useEffect(() => () => {
    timerRefs.current.forEach((timer) => window.clearTimeout(timer));
    timerRefs.current = [];
    void audioContextRef.current?.close();
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !spinning) onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose, spinning]);

  const soundEnabled = () => {
    try {
      return window.localStorage.getItem(GAME_SOUND_STORAGE_KEY) !== "false";
    } catch {
      return true;
    }
  };

  const playTone = (frequency: number, duration: number, volume = 0.035) => {
    if (!soundEnabled()) return;
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = audioContextRef.current ?? new AudioContextClass();
    audioContextRef.current = context;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  };

  const scheduleSpinEffects = (duration: number) => {
    if (reducedMotion) return;
    let elapsed = 0;
    const tick = () => {
      if (elapsed >= duration - 350) return;
      setActiveLight((current) => (current + 1) % 16);
      playTone(380 + (elapsed / duration) * 260, 0.045, 0.018);
      confetti({
        particleCount: 2,
        spread: 35,
        startVelocity: 8,
        gravity: 0.35,
        ticks: 35,
        origin: { x: 0.5, y: 0.49 },
        colors: ["#fbbf24", "#a78bfa", "#22d3ee"],
        zIndex: 1600,
        disableForReducedMotion: true,
      });
      const delay = 65 + Math.round((elapsed / duration) * 135);
      elapsed += delay;
      timerRefs.current.push(window.setTimeout(tick, delay));
    };
    tick();
  };

  const spin = async () => {
    if (spinning || status.state !== "ready") return;
    setSpinning(true);
    setError("");
    playTone(260, 0.12, 0.035);
    try {
      const response = await gameScoreService.spinReward();
      const target = TARGET_INDEX[response.discountPercent];
      const duration = reducedMotion ? 450 : 4400;
      setRotation(6 * 360 + (360 - (target * 45 + 22.5)));
      scheduleSpinEffects(duration);
      timerRefs.current.push(window.setTimeout(() => {
        setResult(response);
        setSpinning(false);
        onStatusChange(response.status);
        playTone(response.discountPercent > 0 ? 880 : 240, 0.35, 0.06);
        if (response.discountPercent > 0) {
          confetti({
            particleCount: 180,
            spread: 105,
            startVelocity: 38,
            origin: { y: 0.55 },
            colors: ["#fbbf24", "#34d399", "#a78bfa", "#fb7185"],
            zIndex: 1600,
            disableForReducedMotion: true,
          });
        }
      }, duration));
    } catch (caught) {
      setSpinning(false);
      setError(caught instanceof Error ? caught.message : "Çark çevrilemedi");
    }
  };

  const copyCode = async () => {
    if (!result?.coupon) return;
    await navigator.clipboard?.writeText(result.coupon.code);
    playTone(720, 0.12, 0.03);
  };

  const stateCopy = {
    locked: {
      eyebrow: "Günlük görev devam ediyor",
      title: "Çark seni bekliyor",
      description: `Üç oyunun her birinde en az ${status.requiredScore} puana ulaş ve bugünkü dönüşünü aç.`,
    },
    ready: {
      eyebrow: "Ödül hakkın hazır",
      title: "Işıklar yandı, sıra sende!",
      description: "Günlük hedef tamamlandı. Tek hakkını kullan ve şansını dene.",
    },
    spun: {
      eyebrow: "Bugünkü tur tamamlandı",
      title: "Yarın yeniden dönüyor",
      description: `Yeni hak ${new Date(status.resetsAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} itibarıyla açılır.`,
    },
  }[status.state];

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-[1500] flex items-center justify-center overflow-y-auto bg-[#070817]/90 p-3 backdrop-blur-xl sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !spinning) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="reward-wheel-title" className="relative my-auto w-full max-w-4xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#0b0d22] text-white shadow-[0_30px_120px_rgba(0,0,0,.65)]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(124,58,237,.28),transparent_34%),radial-gradient(circle_at_85%_75%,rgba(14,165,233,.18),transparent_32%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(rgba(255,255,255,.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.8)_1px,transparent_1px)] [background-size:30px_30px]" />

        <button type="button" onClick={onClose} disabled={spinning} aria-label="Ödül çarkını kapat" className="absolute right-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] text-slate-300 backdrop-blur transition hover:bg-white/15 hover:text-white disabled:opacity-40">
          <X className="h-5 w-5" />
        </button>

        <div className="relative grid lg:grid-cols-[.9fr_1.1fr]">
          <div className="border-b border-white/[0.07] p-5 sm:p-7 lg:border-b-0 lg:border-r">
            <div className="pr-12">
              <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.18em] ${status.state === "ready" ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : status.state === "spun" ? "border-cyan-400/25 bg-cyan-400/10 text-cyan-300" : "border-violet-400/25 bg-violet-400/10 text-violet-300"}`}>
                {status.state === "ready" ? <Sparkles className="h-3.5 w-3.5" /> : status.state === "spun" ? <Check className="h-3.5 w-3.5" /> : <LockKeyhole className="h-3.5 w-3.5" />}
                {stateCopy.eyebrow}
              </span>
              <h2 id="reward-wheel-title" className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">{stateCopy.title}</h2>
              <p className="mt-2 text-xs font-semibold leading-relaxed text-slate-400 sm:text-sm">{stateCopy.description}</p>
            </div>

            <div className="mt-6 flex items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.04] p-4">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">Bugünkü ilerleme</p>
                <p className="mt-1 text-lg font-black">{status.completedGames}/3 görev hazır</p>
              </div>
              <div className="relative h-14 w-14 rounded-full bg-[conic-gradient(#34d399_var(--progress),rgba(255,255,255,.08)_0)] p-1" style={{ "--progress": `${(status.completedGames / 3) * 100}%` } as React.CSSProperties}>
                <div className="flex h-full w-full items-center justify-center rounded-full bg-[#11142b] text-xs font-black">{Math.round((status.completedGames / 3) * 100)}%</div>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {(Object.keys(GAME_DETAILS) as MiniGameId[]).map((gameId) => {
                const game = GAME_DETAILS[gameId];
                const progress = status.progress[gameId];
                const width = Math.min(100, (progress.score / progress.target) * 100);
                return (
                  <div key={gameId} className={`relative overflow-hidden rounded-2xl border p-3.5 ${progress.complete ? "border-emerald-400/25 bg-emerald-400/[0.07]" : "border-white/[0.07] bg-white/[0.035]"}`}>
                    <div className="flex items-center gap-3">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${game.color} text-xl shadow-lg`}>{game.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-black">{game.name}</p>
                          <p className={`text-xs font-black tabular-nums ${progress.complete ? "text-emerald-300" : "text-slate-300"}`}>{progress.score}/{progress.target}</p>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                          <div className={`h-full rounded-full bg-gradient-to-r ${progress.complete ? "from-emerald-400 to-cyan-400" : game.color} transition-all duration-700`} style={{ width: `${width}%` }} />
                        </div>
                      </div>
                      {progress.complete && <Check className="h-4 w-4 shrink-0 text-emerald-300" />}
                    </div>
                  </div>
                );
              })}
            </div>

            {status.state === "locked" && (
              <button type="button" onClick={onPlayGames} disabled={!gamesEnabled} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3.5 text-xs font-black shadow-lg shadow-violet-950/40 transition hover:-translate-y-0.5 hover:from-violet-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-45">
                <Gamepad2 className="h-4 w-4" />
                {gamesEnabled ? "Oyunlara Git" : "Oyunlar şu anda kapalı"}
              </button>
            )}
          </div>

          <div className="flex flex-col items-center justify-center p-5 sm:p-8">
            <div className={`relative h-[19rem] w-[19rem] max-w-full sm:h-[22rem] sm:w-[22rem] ${status.state === "ready" && !spinning ? "animate-pulse motion-reduce:animate-none" : ""}`}>
              <div className={`absolute inset-[-18px] rounded-full blur-2xl transition-opacity ${status.state === "ready" ? "bg-violet-500/30 opacity-100" : "bg-slate-500/10 opacity-40"}`} />
              <div className={`absolute left-1/2 top-[-18px] z-20 -translate-x-1/2 text-5xl text-white drop-shadow-[0_5px_12px_rgba(0,0,0,.8)] ${spinning && !reducedMotion ? "animate-bounce" : ""}`}>▼</div>
              <div className="absolute inset-[-10px] rounded-full border border-violet-300/25 bg-[#171a38] shadow-[inset_0_0_20px_rgba(255,255,255,.08)]">
                {Array.from({ length: 16 }, (_, index) => {
                  const angle = index * 22.5;
                  return <span key={index} className={`absolute left-1/2 top-1/2 h-2.5 w-2.5 rounded-full transition duration-75 ${activeLight === index || (status.state === "ready" && !spinning) ? "bg-amber-200 shadow-[0_0_12px_#fbbf24]" : "bg-white/20"}`} style={{ transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-168px)` }} />;
                })}
              </div>
              <div
                className={`relative h-full w-full rounded-full border-[8px] border-[#f7d66b] shadow-[0_0_45px_rgba(139,92,246,.35),inset_0_0_35px_rgba(0,0,0,.35)] transition-[transform] ease-[cubic-bezier(.08,.7,.08,1)] ${status.state === "locked" ? "saturate-[.55] brightness-75" : ""}`}
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transitionDuration: `${reducedMotion ? 450 : 4400}ms`,
                  background: `conic-gradient(${SEGMENT_COLORS.map((color, index) => `${color} ${index * 45}deg ${(index + 1) * 45}deg`).join(",")})`,
                }}
              >
                {labels.map(({ label, angle }) => (
                  <span key={`${label}-${angle}`} className="absolute left-1/2 top-1/2 text-xs font-black tracking-wider text-white drop-shadow-[0_2px_4px_rgba(0,0,0,.8)] sm:text-sm" style={{ transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-128px) rotate(${-angle}deg)` }}>{label}</span>
                ))}
              </div>
              <button type="button" onClick={spin} disabled={spinning || status.state !== "ready"} aria-label={status.state === "ready" ? "Ödül çarkını çevir" : "Ödül çarkı kilitli"} className={`absolute left-1/2 top-1/2 z-20 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-[6px] border-white text-xs font-black shadow-[0_8px_30px_rgba(0,0,0,.55)] transition ${status.state === "ready" ? "bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 text-slate-950 hover:scale-105 active:scale-95" : "bg-[#15182f] text-slate-400"}`}>
                {spinning ? <Loader2 className="h-7 w-7 animate-spin" /> : status.state === "locked" ? <LockKeyhole className="h-7 w-7" /> : status.state === "spun" ? <Check className="h-7 w-7" /> : <Gift className="h-7 w-7" />}
                <span className="mt-1">{spinning ? "DÖNÜYOR" : status.state === "ready" ? "ÇEVİR" : status.state === "spun" ? "TAMAM" : "KİLİTLİ"}</span>
              </button>
              {status.state === "locked" && (
                <div className="absolute inset-0 z-10 flex items-center justify-center rounded-full bg-slate-950/25 backdrop-blur-[1px]">
                  <span className="mt-36 rounded-full border border-white/10 bg-slate-950/80 px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-slate-300">{status.completedGames}/3 hedef tamamlandı</span>
                </div>
              )}
            </div>

            {result ? (
              <div className="mt-7 w-full rounded-2xl border border-white/10 bg-white/[0.06] p-5 text-center animate-scale-in">
                {result.coupon ? (
                  <>
                    <p className="text-2xl font-black text-emerald-300">%{result.discountPercent} indirim kazandın!</p>
                    <button type="button" onClick={copyCode} className="mx-auto mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-4 py-3 font-mono text-sm font-black hover:bg-white/15">{result.coupon.code} <Copy className="h-4 w-4" /></button>
                    <p className="mt-2 text-[10px] font-bold text-slate-400">Son kullanım: {new Date(`${result.coupon.expiresOn}T12:00:00`).toLocaleDateString("tr-TR")}</p>
                  </>
                ) : (
                  <>
                    <p className="text-xl font-black">Bu kez indirim çıkmadı.</p>
                    <p className="mt-1 text-xs font-semibold text-slate-400">Yarın yeni hedeflerle tekrar deneyebilirsin.</p>
                  </>
                )}
              </div>
            ) : status.state === "spun" ? (
              <div className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.06] p-4 text-xs font-bold text-cyan-200"><Clock3 className="h-4 w-4" /> Bugünkü çark hakkını kullandın. Yarın tekrar gel!</div>
            ) : (
              <p className="mt-7 text-center text-[10px] font-semibold leading-relaxed text-slate-500">Her çeviriş sürprizlerle dolu. Günlük tek hakkın için bol şans!</p>
            )}
            {error && <p className="mt-3 text-xs font-bold text-rose-300">{error}</p>}
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
};

export default RewardWheelModal;
