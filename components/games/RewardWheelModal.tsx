import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import confetti from "canvas-confetti";
import { Check, Clock3, Copy, Gamepad2, Gift, Loader2, LockKeyhole, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { gameScoreService } from "../../services/gameScoreService";
import type { GameRewardSpinResponse, GameRewardStatus, MiniGameId } from "../../types";
import { useRewardWheelAudio, type WheelVolumeLevel } from "./useRewardWheelAudio";

interface RewardWheelModalProps {
  status: GameRewardStatus;
  gamesEnabled: boolean;
  isAdmin: boolean;
  onStatusChange: (status: GameRewardStatus) => void;
  onPlayGames: () => void;
  onClose: () => void;
}

const SEGMENTS = ["PAS", "%10", "PAS", "%50", "PAS", "%100", "PAS", "%10"];
const SEGMENT_COLORS = ["#312e81", "#059669", "#6d28d9", "#e11d48", "#4338ca", "#f59e0b", "#7e22ce", "#0d9488"];
const TARGET_INDEX: Record<0 | 10 | 50, number> = { 0: 0, 10: 1, 50: 3 };
const GAME_DETAILS: Record<MiniGameId, { name: string; emoji: string; color: string }> = {
  hunger: { name: "Açlık Canavarı", emoji: "👹", color: "from-rose-500 to-orange-500" },
  memory: { name: "Hafıza Tepsisi", emoji: "🧠", color: "from-violet-500 to-indigo-500" },
  tower: { name: "Döner Kulesi", emoji: "🥙", color: "from-amber-400 to-orange-500" },
};
const VOLUME_OPTIONS: Array<{ id: WheelVolumeLevel; label: string }> = [
  { id: "low", label: "Düşük" },
  { id: "medium", label: "Orta" },
  { id: "high", label: "Yüksek" },
];
type WheelStage = "idle" | "spinning" | "win" | "loss";

const RewardWheelModal: React.FC<RewardWheelModalProps> = ({ status, gamesEnabled, isAdmin, onStatusChange, onPlayGames, onClose }) => {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [activeLight, setActiveLight] = useState(0);
  const [result, setResult] = useState<GameRewardSpinResponse | null>(null);
  const [error, setError] = useState("");
  const [stage, setStage] = useState<WheelStage>("idle");
  const [lossMessageSettled, setLossMessageSettled] = useState(false);
  const [waking, setWaking] = useState(false);
  const timerRefs = useRef<number[]>([]);
  const audio = useRewardWheelAudio();
  const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const labels = useMemo(() => SEGMENTS.map((label, index) => ({ label, angle: index * 45 + 22.5 })), []);
  const inactiveView = status.state === "spun" && stage === "idle";
  const readyView = status.state === "ready" && stage === "idle";
  const rainActive = inactiveView;

  useEffect(() => {
    if (readyView) audio.startReadyMusic();
    else audio.stopReadyMusic();

    return audio.stopReadyMusic;
  }, [audio.startReadyMusic, audio.stopReadyMusic, readyView]);

  useEffect(() => {
    if (inactiveView) audio.startInactiveMusic();
    else audio.stopInactiveMusic();

    return audio.stopInactiveMusic;
  }, [audio.startInactiveMusic, audio.stopInactiveMusic, inactiveView]);

  useEffect(() => () => {
    timerRefs.current.forEach((timer) => window.clearTimeout(timer));
    timerRefs.current = [];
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

  const scheduleSpinEffects = (duration: number) => {
    if (reducedMotion) return;
    let elapsed = 0;
    const tick = () => {
      if (elapsed >= duration - 350) return;
      setActiveLight((current) => (current + 1) % 16);
      audio.playTick(elapsed / duration);
      const delay = 65 + Math.round((elapsed / duration) * 135);
      elapsed += delay;
      timerRefs.current.push(window.setTimeout(tick, delay));
    };
    tick();
  };

  const spin = async () => {
    if (spinning || status.state !== "ready") return;
    confetti.reset();
    setSpinning(true);
    setStage("spinning");
    setError("");
    try {
      const response = await gameScoreService.spinReward();
      const wonReward =
        response.outcome === "discount" &&
        response.discountPercent > 0 &&
        response.coupon !== null;
      const target = wonReward
        ? TARGET_INDEX[response.discountPercent]
        : TARGET_INDEX[0];
      const duration = reducedMotion ? 450 : 4400;
      setRotation((currentRotation) => {
        const currentAngle = ((currentRotation % 360) + 360) % 360;
        const targetAngle = (360 - (target * 45 + 22.5)) % 360;
        const alignment = (targetAngle - currentAngle + 360) % 360;
        return currentRotation + 6 * 360 + alignment;
      });
      audio.startSpinMusic(duration);
      scheduleSpinEffects(duration);
      timerRefs.current.push(window.setTimeout(() => {
        setResult(response);
        setSpinning(false);
        setStage(wonReward ? "win" : "loss");
        onStatusChange(response.status);
        if (wonReward) {
          audio.playWin();
          confetti({
            particleCount: 180,
            spread: 105,
            startVelocity: 38,
            origin: { y: 0.55 },
            colors: ["#fbbf24", "#34d399", "#a78bfa", "#fb7185"],
            zIndex: 1600,
            disableForReducedMotion: true,
          });
          timerRefs.current.push(window.setTimeout(() => {
            confetti({
              particleCount: 90,
              spread: 150,
              startVelocity: 24,
              origin: { y: 0.48 },
              colors: ["#fde68a", "#ffffff", "#67e8f9"],
              zIndex: 1600,
              disableForReducedMotion: true,
            });
          }, 380));
        } else {
          confetti.reset();
          audio.playLoss();
          setLossMessageSettled(false);
          timerRefs.current.push(window.setTimeout(() => {
            setLossMessageSettled(true);
          }, reducedMotion ? 0 : 2750));
        }
      }, duration));
    } catch (caught) {
      setSpinning(false);
      setStage("idle");
      setError(caught instanceof Error ? caught.message : "Çark çevrilemedi");
    }
  };

  const awakenWheel = async () => {
    if (!isAdmin || waking || status.state !== "spun") return;
    setWaking(true);
    setError("");
    try {
      const nextStatus = await gameScoreService.awakenReward();
      audio.stopInactiveMusic();
      setResult(null);
      setStage("idle");
      setLossMessageSettled(false);
      onStatusChange(nextStatus);
      audio.startReadyMusic();
    } catch (wakeError) {
      setError(wakeError instanceof Error ? wakeError.message : "Çark uyandırılamadı");
    } finally {
      setWaking(false);
    }
  };

  const awakenButton = isAdmin && status.state === "spun" ? (
    <button
      type="button"
      onClick={awakenWheel}
      disabled={waking}
      className="relative mx-auto mt-3 flex items-center justify-center gap-2 rounded-xl border border-amber-200/30 bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 px-4 py-2.5 text-[10px] font-black uppercase tracking-wider text-slate-950 shadow-lg shadow-orange-950/30 transition hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 disabled:cursor-wait disabled:opacity-60 motion-reduce:transform-none"
    >
      {waking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
      {waking ? "Uyandırılıyor..." : "Çarkı Uyandır"}
    </button>
  ) : null;

  const copyCode = async () => {
    if (!result?.coupon) return;
    await navigator.clipboard?.writeText(result.coupon.code);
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
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="reward-wheel-title"
        onPointerDownCapture={() => {
          if (status.state === "ready" && stage === "idle") audio.startReadyMusic();
          if (inactiveView) audio.startInactiveMusic();
        }}
        className={`relative my-auto w-full max-w-4xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#0b0d22] text-white shadow-[0_30px_120px_rgba(0,0,0,.65)] ${stage === "loss" && !reducedMotion ? "animate-wheel-loss-shake" : ""} ${stage === "win" ? "animate-wheel-win-glow" : ""}`}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(124,58,237,.28),transparent_34%),radial-gradient(circle_at_85%_75%,rgba(14,165,233,.18),transparent_32%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(rgba(255,255,255,.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.8)_1px,transparent_1px)] [background-size:30px_30px]" />
        <div className={`pointer-events-none absolute inset-0 z-20 bg-slate-950 transition-opacity duration-700 ${stage === "loss" ? "opacity-65" : inactiveView ? "opacity-35" : "opacity-0"}`} />
        {rainActive && !reducedMotion && (
          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
            {Array.from({ length: 18 }, (_, index) => (
              <span
                key={index}
                className="absolute -top-10 animate-wheel-sad-rain text-xl opacity-0"
                style={{
                  left: `${4 + ((index * 17) % 92)}%`,
                  animationDelay: inactiveView
                    ? `-${(index % 6) * 0.28}s`
                    : `${(index % 6) * 0.18}s`,
                  animationDuration: `${1.5 + (index % 4) * 0.24}s`,
                  animationIterationCount: inactiveView ? "infinite" : 1,
                }}
              >
                {index % 3 === 0 ? "💧" : "•"}
              </span>
            ))}
          </div>
        )}
        {stage === "win" && !reducedMotion && (
          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
            {Array.from({ length: 18 }, (_, index) => {
              const angle = (index / 18) * Math.PI * 2;
              const distance = 120 + (index % 4) * 28;
              return (
                <span
                  key={index}
                  className="absolute left-1/2 top-1/2 animate-wheel-win-star text-2xl opacity-0"
                  style={{
                    "--star-x": `${Math.cos(angle) * distance}px`,
                    "--star-y": `${Math.sin(angle) * distance}px`,
                    animationDelay: `${(index % 6) * 0.08}s`,
                  } as React.CSSProperties}
                >
                  {index % 3 === 0 ? "⭐" : index % 3 === 1 ? "✦" : "✨"}
                </span>
              );
            })}
          </div>
        )}

        <div className="absolute right-16 top-4 z-30 flex items-center rounded-xl border border-white/10 bg-black/20 p-1 backdrop-blur-md" aria-label="Çark ses seviyesi">
          {audio.soundEnabled ? (
            <>
              <Volume2 className="mx-1.5 h-4 w-4 text-violet-300" aria-hidden="true" />
              {VOLUME_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  disabled={spinning}
                  aria-pressed={audio.volumeLevel === option.id}
                  aria-label={`Çark sesi: ${option.label}`}
                  onClick={() => audio.setVolumeLevel(option.id)}
                  className={`rounded-lg px-2 py-1.5 text-[8px] font-black uppercase tracking-wide transition disabled:cursor-not-allowed disabled:opacity-50 ${audio.volumeLevel === option.id ? "bg-violet-500 text-white shadow-md shadow-violet-950/40" : "text-slate-400 hover:bg-white/10 hover:text-white"}`}
                >
                  {option.label}
                </button>
              ))}
            </>
          ) : (
            <span className="flex items-center gap-1.5 px-2 py-1 text-[9px] font-bold text-slate-400">
              <VolumeX className="h-4 w-4" /> Oyun sesi kapalı
            </span>
          )}
        </div>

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

          <div className="relative z-[21] flex flex-col items-center justify-center p-5 sm:p-8">
            <div className={`relative h-[19rem] w-[19rem] max-w-full transition duration-700 sm:h-[22rem] sm:w-[22rem] ${status.state === "ready" && !spinning ? "animate-pulse motion-reduce:animate-none" : ""} ${stage === "loss" ? "grayscale saturate-0 brightness-50" : inactiveView ? "grayscale-[.7] saturate-50 brightness-75" : ""} ${stage === "win" ? "scale-[1.03]" : ""}`}>
              {stage === "spinning" && !reducedMotion && (
                <span className="pointer-events-none absolute -inset-8 animate-wheel-arcade-aura rounded-full bg-[conic-gradient(from_0deg,transparent,#22d3ee,transparent,#fbbf24,transparent,#a78bfa,transparent)] opacity-70 blur-xl" aria-hidden="true" />
              )}
              <div className={`absolute inset-[-18px] rounded-full blur-2xl transition-opacity ${status.state === "ready" ? "bg-violet-500/30 opacity-100" : "bg-slate-500/10 opacity-40"}`} />
              {stage === "spinning" && (
                <>
                  <span className="pointer-events-none absolute inset-[30%] z-10 animate-ping rounded-full border-4 border-cyan-300/60 motion-reduce:animate-none" />
                  <span className="pointer-events-none absolute inset-[22%] z-10 animate-ping rounded-full border-2 border-violet-300/40 [animation-delay:180ms] motion-reduce:animate-none" />
                </>
              )}
              <div className={`absolute left-1/2 top-[-18px] z-20 -translate-x-1/2 text-5xl text-white drop-shadow-[0_5px_12px_rgba(0,0,0,.8)] ${spinning && !reducedMotion ? "animate-wheel-pointer-rattle" : ""}`}>▼</div>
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
              <button type="button" onClick={spin} disabled={spinning || status.state !== "ready"} aria-label={status.state === "ready" ? "Ödül çarkını çevir" : "Ödül çarkı kilitli"} className={`absolute left-1/2 top-1/2 z-20 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-[6px] border-white text-xs font-black shadow-[0_8px_30px_rgba(0,0,0,.55)] transition ${status.state === "ready" ? "bg-gradient-to-br from-amber-300 via-orange-400 to-rose-500 text-slate-950 hover:scale-105 active:scale-95" : "bg-[#15182f] text-slate-400"} ${stage === "spinning" ? "animate-wheel-center-charge" : ""}`}>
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
              <div className={`mt-7 w-full rounded-2xl border p-5 text-center animate-scale-in ${stage === "win" ? "animate-wheel-coupon-glow border-emerald-300/30 bg-emerald-400/[0.09]" : "border-slate-500/25 bg-slate-900/80"}`}>
                {result.coupon ? (
                  <>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-300">Büyük sürpriz</p>
                    <p className="mt-1 animate-wheel-prize-pop text-3xl font-black text-emerald-300 motion-reduce:animate-none">%{result.discountPercent} indirim kazandın!</p>
                    <button type="button" onClick={copyCode} className="mx-auto mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-4 py-3 font-mono text-sm font-black hover:bg-white/15">{result.coupon.code} <Copy className="h-4 w-4" /></button>
                    <p className="mt-2 text-[10px] font-bold text-slate-400">Son kullanım: {new Date(`${result.coupon.expiresOn}T12:00:00`).toLocaleDateString("tr-TR")}</p>
                  </>
                ) : (
                  <>
                    <div className="relative mx-auto h-20 w-24" aria-hidden="true">
                      <div className="absolute left-0 top-1 flex h-16 w-16 items-center justify-center rounded-3xl bg-slate-800 text-4xl shadow-inner animate-wheel-sad-face motion-reduce:animate-none">😢</div>
                      <span className="absolute bottom-0 right-0 -rotate-12 rounded-lg border-2 border-slate-400 bg-slate-950 px-2.5 py-1 text-sm font-black tracking-[0.16em] text-slate-300 shadow-xl animate-wheel-pass-stamp motion-reduce:animate-none">PAS</span>
                    </div>
                    <p className="mt-3 text-2xl font-black text-slate-100">Şans bugün izinli</p>
                    <div className="mt-2 flex min-h-[3.5rem] items-center justify-center">
                      {lossMessageSettled ? (
                        <div
                          key="retry-message"
                          className="animate-wheel-retry-reveal rounded-xl border border-cyan-300/20 bg-gradient-to-r from-cyan-400/10 via-indigo-400/10 to-violet-400/10 px-4 py-2.5 shadow-[0_0_22px_rgba(34,211,238,.08)] motion-reduce:animate-none"
                        >
                          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-cyan-300">
                            Perde kapanmadı
                          </p>
                          <p className="mt-0.5 flex items-center justify-center gap-1.5 text-sm font-black text-white">
                            <span className="animate-spin text-base [animation-duration:3s] motion-reduce:animate-none" aria-hidden="true">↻</span>
                            Yarın şansını yeniden ateşle!
                          </p>
                        </div>
                      ) : (
                        <p
                          key="suspense-message"
                          className="animate-wheel-loss-whisper text-xs font-semibold italic tracking-wide text-slate-400 motion-reduce:animate-none"
                        >
                          Bir umut vardı… çark son anda fikrini değiştirdi
                          <span className="ml-1 inline-block animate-pulse not-italic text-slate-200 motion-reduce:animate-none">•••</span>
                        </p>
                      )}
                    </div>
                    {awakenButton}
                  </>
                )}
              </div>
            ) : status.state === "spun" ? (
              <div className="relative z-[25] mt-7 w-full overflow-hidden rounded-2xl border border-cyan-300/20 bg-gradient-to-b from-slate-900/95 to-indigo-950/95 p-4 text-center shadow-[inset_0_1px_rgba(255,255,255,.06),0_16px_45px_rgba(2,6,23,.38)] animate-wheel-inactive-card motion-reduce:animate-none">
                <div className="pointer-events-none absolute inset-0 animate-wheel-inactive-sheen bg-[linear-gradient(115deg,transparent_28%,rgba(125,211,252,.12)_46%,transparent_64%)] motion-reduce:animate-none" />

                <div className="relative mx-auto h-16 w-28" aria-hidden="true">
                  <span className="absolute left-0 top-3 animate-wheel-cloud-drift text-3xl opacity-70 motion-reduce:animate-none">☁️</span>
                  <span className="absolute right-0 top-1 animate-wheel-cloud-drift text-2xl opacity-50 [animation-delay:-1.4s] motion-reduce:animate-none">☁️</span>
                  <span className="absolute left-1/2 top-3 -translate-x-1/2 animate-wheel-inactive-float text-4xl drop-shadow-[0_8px_12px_rgba(0,0,0,.4)] motion-reduce:animate-none">🎡</span>
                  <span className="absolute right-2 top-0 animate-wheel-zzz text-xs font-black text-cyan-200 motion-reduce:animate-none">Z</span>
                  <span className="absolute right-0 -top-2 animate-wheel-zzz text-base font-black text-cyan-100 [animation-delay:.5s] motion-reduce:animate-none">z</span>
                </div>

                <p className="relative mt-1 text-base font-black text-white">Çark pijamalarını giydi! 😴</p>
                <p className="relative mt-1 text-[11px] font-semibold leading-relaxed text-slate-300">
                  Bugünkü tur tamam; şans motoru yarın yeniden çalışacak.
                </p>
                <div className="relative mx-auto mt-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.16em] text-cyan-200 animate-pulse motion-reduce:animate-none">
                  <Clock3 className="h-3.5 w-3.5" /> Yarın yeniden oyunda
                </div>
                {awakenButton}
              </div>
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
