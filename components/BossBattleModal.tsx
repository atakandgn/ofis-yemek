import React, { useCallback, useEffect, useRef, useState, lazy, Suspense } from "react";
import ReactDOM from "react-dom";
import confetti from "canvas-confetti";
import { themedConfettiColors } from "../utils/themedConfetti";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Gamepad2,
  Sparkles,
  X,
} from "lucide-react";
const HungerBossGame = lazy(() => import("./HungerBossGame"));
const CourierRouteGame = lazy(() => import("./games/CourierRouteGame"));
const DonerTowerGame = lazy(() => import("./games/DonerTowerGame"));
const MemoryTrayGame = lazy(() => import("./games/MemoryTrayGame"));
const MenuDetectiveGame = lazy(() => import("./games/MenuDetectiveGame"));
const PackingBeltGame = lazy(() => import("./games/PackingBeltGame"));
import {
  BOOST_EFFECTS,
  BOOSTS,
  GAME_CATALOG,
  GAME_OPTIONS,
  type BoostCatalogEntry,
} from "./games/gameCatalog";
import type { MiniGameId, MiniGameProps } from "./games/gameTypes";

interface BossBattleModalProps {
  onDismiss: () => void;
  onStart: () => void;
}

const GAME_COMPONENTS: Record<MiniGameId, React.ComponentType<MiniGameProps>> = {
  hunger: HungerBossGame,
  memory: MemoryTrayGame,
  tower: DonerTowerGame,
  courier: CourierRouteGame,
  packing: PackingBeltGame,
  detective: MenuDetectiveGame,
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const GAME_SOUND_STORAGE_KEY = "ete-game-sound-enabled";

const BossBattleModal: React.FC<BossBattleModalProps> = ({
  onDismiss,
  onStart,
}) => {
  const [selectedBoost, setSelectedBoost] =
    useState<BoostCatalogEntry | null>(null);
  const [selectedGame, setSelectedGame] = useState<MiniGameId | null>(null);
  const [phase, setPhase] =
    useState<"game-select" | "boost-select" | "game">("game-select");
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const savedPreference = window.localStorage.getItem(
        GAME_SOUND_STORAGE_KEY,
      );
      return savedPreference === null ? true : savedPreference === "true";
    } catch {
      return true;
    }
  });
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const firstGameButtonRef = useRef<HTMLButtonElement>(null);
  const firstBoostButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onDismiss();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusableElements = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusableElements.length === 0) return;

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [onDismiss]);

  useEffect(() => {
    if (selectedBoost && phase === "boost-select") {
      startButtonRef.current?.focus({ preventScroll: true });
    } else if (phase === "game-select") {
      firstGameButtonRef.current?.focus({ preventScroll: true });
    } else if (phase === "boost-select") {
      firstBoostButtonRef.current?.focus({ preventScroll: true });
    }
  }, [phase, selectedBoost]);

  const selectBoost = (boost: BoostCatalogEntry) => {
    setSelectedBoost(boost);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    confetti({
      particleCount: 35,
      spread: 65,
      startVelocity: 24,
      origin: { x: 0.42, y: 0.55 },
      colors: themedConfettiColors(["#6366f1", "#8b5cf6", "#f59e0b", "#f43f5e"]),
      zIndex: 1400,
      disableForReducedMotion: true,
    });
    confetti({
      particleCount: 35,
      spread: 65,
      startVelocity: 24,
      origin: { x: 0.58, y: 0.55 },
      colors: themedConfettiColors(["#6366f1", "#8b5cf6", "#06b6d4", "#f59e0b"]),
      zIndex: 1400,
      disableForReducedMotion: true,
    });
  };

  const selectGame = (gameId: MiniGameId) => {
    setSelectedGame(gameId);
    setSelectedBoost(null);
    setPhase("boost-select");
  };

  const chooseAnotherGame = () => {
    setSelectedGame(null);
    setSelectedBoost(null);
    setPhase("game-select");
  };

  const toggleSound = useCallback(() => {
    setSoundEnabled((enabled) => {
      const nextEnabled = !enabled;
      try {
        window.localStorage.setItem(
          GAME_SOUND_STORAGE_KEY,
          String(nextEnabled),
        );
      } catch {
        // Sound still works for this session when storage is unavailable.
      }
      return nextEnabled;
    });
  }, []);

  const activeGame = selectedGame ? GAME_CATALOG[selectedGame] : null;
  const ActiveGameComponent = selectedGame
    ? GAME_COMPONENTS[selectedGame]
    : null;

  const phaseContent = {
    "game-select": {
      eyebrow: "Bölüm 01 · Görev Seçimi",
      title: "Bugünkü mini görevini seç.",
      description:
        "Altı farklı görevden birini seç; özel gücünü sonraki adımda bilinçli olarak belirle.",
      emoji: "🎮",
    },
    "boost-select": {
      eyebrow: "Bölüm 02 · Özel Güç Seçimi",
      title: `${activeGame?.name ?? "Görev"} için gücünü seç.`,
      description:
        activeGame?.instructions ?? "Her gücün bu oyundaki etkisini karşılaştır.",
      emoji: activeGame?.emoji ?? "⚔️",
    },
    game: {
      eyebrow: "Bölüm 03 · Oyun Alanı",
      title: activeGame?.name ?? "Görev başlıyor.",
      description: `${selectedBoost?.emoji ?? "⚡"} ${selectedBoost?.name ?? "Güçlendirme"} aktif. ${activeGame?.description ?? "Hazır ol."}`,
      emoji: activeGame?.emoji ?? "🎯",
    },
  }[phase];

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-md animate-backdrop-fade"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="boss-battle-title"
        aria-describedby="boss-battle-description"
        className="relative my-auto w-full max-w-3xl overflow-hidden rounded-[2rem] border border-white/60 bg-white shadow-2xl shadow-indigo-950/40 animate-scale-in dark:border-white/10 dark:bg-zinc-900"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onDismiss}
          aria-label="Boss Battle penceresini kapat"
          className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.08] text-white backdrop-blur-sm transition hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-white/80"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="relative">
          <div className="relative overflow-hidden border-b border-white/10 bg-slate-950 text-white">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(99,102,241,0.42),transparent_35%),radial-gradient(circle_at_85%_70%,rgba(168,85,247,0.28),transparent_34%)]" />
            <div className="pointer-events-none absolute inset-0 opacity-[0.08] [background-image:linear-gradient(rgba(255,255,255,0.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.8)_1px,transparent_1px)] [background-size:28px_28px]" />

            <div className="relative px-5 pb-5 pt-5 sm:px-8 sm:pb-6">
              <div className="flex items-center justify-between gap-4 pr-12">
                <div className="inline-flex items-center gap-2 rounded-lg border border-indigo-400/25 bg-indigo-400/10 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-indigo-200 sm:text-[10px]">
                  <Gamepad2 className="h-3.5 w-3.5" />
                  Foody Quest
                </div>
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500 sm:text-[10px]">
                  Mesai modu
                </span>
              </div>

              <div className="mt-4 flex items-end justify-between gap-5">
                <div className="min-w-0">
                  <p className="mb-1.5 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-300">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
                    </span>
                    {phaseContent.eyebrow}
                  </p>
                  <h2
                    id="boss-battle-title"
                    className="text-2xl font-black tracking-tight sm:text-3xl"
                  >
                    {phaseContent.title}
                  </h2>
                  <p
                    id="boss-battle-description"
                    className="mt-1.5 max-w-xl text-xs font-medium leading-relaxed text-slate-400 sm:text-sm"
                  >
                    {phaseContent.description}
                  </p>
                </div>

                <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.07] text-3xl shadow-2xl shadow-indigo-950 backdrop-blur-sm sm:flex">
                  {phaseContent.emoji}
                </div>
              </div>

              <div
                className="mt-5 grid grid-cols-4 gap-1.5 sm:gap-2"
                aria-label="Görev ilerlemesi"
              >
                {[
                  {
                    label: "Oyun seç",
                    state: phase === "game-select" ? "active" : "done",
                  },
                  {
                    label: "Güç seç",
                    state:
                      phase === "boost-select"
                        ? "active"
                        : phase === "game"
                          ? "done"
                          : "waiting",
                  },
                  {
                    label: "Oyna",
                    state: phase === "game" ? "active" : "waiting",
                  },
                  { label: "Sipariş", state: "waiting" },
                ].map((step, index) => (
                  <div
                    key={step.label}
                    className={`flex items-center gap-1.5 rounded-lg border px-1.5 py-2 sm:gap-2 sm:px-2.5 ${
                      step.state === "active"
                        ? "border-indigo-400/35 bg-indigo-400/15 text-white"
                        : step.state === "done"
                          ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                          : "border-white/[0.06] bg-white/[0.03] text-slate-500"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[9px] font-black ${
                        step.state === "active"
                          ? "bg-indigo-500 text-white"
                          : step.state === "done"
                            ? "bg-emerald-500 text-white"
                            : "bg-white/[0.07] text-slate-500"
                      }`}
                    >
                      {step.state === "done" ? <Check className="h-3 w-3" /> : index + 1}
                    </span>
                    <span className="truncate text-[9px] font-extrabold uppercase tracking-wider sm:text-[10px]">
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {phase === "game-select" ? (
            <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {GAME_OPTIONS.map((game, index) => (
                  <button
                    key={game.id}
                    ref={index === 0 ? firstGameButtonRef : undefined}
                    type="button"
                    onClick={() => selectGame(game.id)}
                    className={`group overflow-hidden rounded-2xl border-2 border-slate-100 bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-indigo-300/60 dark:border-zinc-700 dark:bg-zinc-800 ${game.glow}`}
                  >
                    <span className={`flex h-20 items-center justify-center bg-gradient-to-br ${game.accent} text-4xl`}>
                      {game.emoji}
                    </span>
                    <span className="block p-4">
                      <span className="block text-sm font-black text-slate-900 dark:text-white">
                        {game.name}
                      </span>
                      <span className="mt-1.5 block min-h-10 text-[11px] font-semibold leading-relaxed text-slate-500 dark:text-zinc-400">
                        {game.description}
                      </span>
                      <span className="mt-3 flex flex-wrap gap-1.5">
                        {[game.type, game.duration, game.difficulty].map((detail) => (
                          <span key={detail} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-slate-500 dark:bg-zinc-900 dark:text-zinc-400">
                            {detail === game.duration && <Clock3 className="h-2.5 w-2.5" />}
                            {detail}
                          </span>
                        ))}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-center text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                Önce görevini seç; güçlerin bu oyundaki gerçek etkilerini sonraki adımda karşılaştır.
              </p>
            </div>
          ) : phase === "boost-select" && activeGame ? (
            <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={chooseAnotherGame}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-indigo-300"
                >
                  <ArrowLeft className="h-4 w-4" /> Oyunlara Dön
                </button>
                <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-[10px] font-black text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
                  {activeGame.emoji} Seçili oyun: {activeGame.name}
                </span>
              </div>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-3.5 dark:border-indigo-900/60 dark:bg-indigo-950/25">
                <p className="text-[9px] font-black uppercase tracking-[0.17em] text-indigo-500 dark:text-indigo-300">
                  Nasıl oynanır?
                </p>
                <p className="mt-1 text-xs font-bold leading-relaxed text-slate-700 dark:text-zinc-200">
                  {activeGame.instructions}
                </p>
              </div>

              <div className="relative mt-4 grid gap-3 sm:grid-cols-3">
                {BOOSTS.map((boost, index) => {
                  const isSelected = selectedBoost?.id === boost.id;
                  return (
                    <button
                      key={boost.id}
                      ref={index === 0 ? firstBoostButtonRef : undefined}
                      type="button"
                      onClick={() => selectBoost(boost)}
                      aria-pressed={isSelected}
                      className={`group relative overflow-hidden rounded-2xl border-2 p-4 text-left transition duration-200 focus:outline-none focus:ring-4 focus:ring-indigo-300/60 dark:focus:ring-indigo-700/60 ${
                        isSelected
                          ? boost.selected
                          : "border-slate-100 bg-white hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg dark:border-zinc-700 dark:bg-zinc-800 dark:hover:border-indigo-700"
                      }`}
                    >
                      <span className={`mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${boost.accent} text-2xl shadow-lg transition-transform group-hover:rotate-3 group-hover:scale-105`}>
                        {boost.emoji}
                      </span>
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-slate-500 dark:bg-zinc-900 dark:text-zinc-400">
                        {boost.strategy}
                      </span>
                      <span className="mt-2 block text-sm font-black text-slate-900 dark:text-white sm:text-base">
                        {boost.name}
                      </span>
                      <span className="mt-1 block text-[10px] font-semibold leading-relaxed text-slate-500 dark:text-zinc-400">
                        {boost.tagline}
                      </span>
                      <span className="mt-3 block border-t border-slate-200/70 pt-3 text-[11px] font-bold leading-relaxed text-slate-700 dark:border-zinc-700 dark:text-zinc-200">
                        {BOOST_EFFECTS[activeGame.id][boost.id]}
                      </span>
                      {isSelected && (
                        <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                          <Check className="h-4 w-4" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div aria-live="polite" className={`relative mt-5 overflow-hidden transition-all duration-300 ${selectedBoost ? "max-h-80 translate-y-0 opacity-100" : "max-h-0 translate-y-2 opacity-0"}`}>
                {selectedBoost && (
                  <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 p-4 shadow-2xl shadow-indigo-950/20 dark:border-white/10 sm:p-5">
                    <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${selectedBoost.accent}`} />
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-[9px] font-black uppercase tracking-[0.16em] text-indigo-300">
                          {activeGame.name} üzerindeki etkisi
                        </p>
                        <p className="mt-1 text-xs font-bold leading-relaxed text-slate-200 sm:text-sm">
                          {BOOST_EFFECTS[activeGame.id][selectedBoost.id]}
                        </p>
                      </div>
                    </div>
                    <button
                      ref={startButtonRef}
                      type="button"
                      onClick={() => setPhase("game")}
                      className="group mt-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-4 py-3.5 text-left text-white shadow-xl shadow-indigo-950/40 transition hover:-translate-y-0.5 focus:outline-none focus:ring-4 focus:ring-indigo-400/50 active:translate-y-0 motion-reduce:transform-none"
                    >
                      <span>
                        <span className="block text-[9px] font-black uppercase tracking-[0.18em] text-indigo-100">
                          {selectedBoost.emoji} {selectedBoost.name} hazır
                        </span>
                        <span className="mt-0.5 block text-sm font-black sm:text-base">
                          Bu güçle oyuna başla
                        </span>
                      </span>
                      <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                    </button>
                  </div>
                )}
              </div>

              {!selectedBoost && (
                <p className="mt-4 text-center text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                  Etkileri karşılaştır ve oyun tarzına uygun özel gücü seç.
                </p>
              )}
            </div>
          ) : phase === "game" && selectedBoost && ActiveGameComponent ? (
              <Suspense fallback={<p role="status" className="p-8 text-center">Oyun yükleniyor…</p>}><ActiveGameComponent
                boostId={selectedBoost.id}
                soundEnabled={soundEnabled}
                onToggleSound={toggleSound}
                onChooseGame={chooseAnotherGame}
                onGoToOrder={onStart}
              /></Suspense>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default BossBattleModal;
