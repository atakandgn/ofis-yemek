import React, { useCallback, useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock3,
  Gamepad2,
  Sparkles,
  X,
} from "lucide-react";
import HungerBossGame from "./HungerBossGame";
import DonerTowerGame from "./games/DonerTowerGame";
import MemoryTrayGame from "./games/MemoryTrayGame";
import type { BossBoostId, MiniGameId } from "./games/gameTypes";

interface BossBattleModalProps {
  onDismiss: () => void;
  onStart: () => void;
}

interface Boost {
  id: BossBoostId;
  name: string;
  emoji: string;
  tagline: string;
  result: string;
  accent: string;
  selected: string;
}

interface GameOption {
  id: MiniGameId;
  name: string;
  emoji: string;
  type: string;
  duration: string;
  difficulty: string;
  description: string;
  accent: string;
  glow: string;
}

const BOOSTS: Boost[] = [
  {
    id: "focus",
    name: "Odak İksiri",
    emoji: "☕",
    tagline: "Zihin sisini dağıtır",
    result: "Oyun kolaylaşır ve pozitif puanlar %20 artar",
    accent: "from-amber-400 to-orange-500",
    selected:
      "border-amber-400 bg-amber-50 ring-4 ring-amber-200/60 dark:bg-amber-950/30 dark:ring-amber-900/40",
  },
  {
    id: "doner",
    name: "Döner Zırhı",
    emoji: "🥙",
    tagline: "Açlık hasarını emer",
    result: "İlk hatayı emer; Döner Kulesi'nde +1 can verir",
    accent: "from-rose-500 to-orange-500",
    selected:
      "border-rose-400 bg-rose-50 ring-4 ring-rose-200/60 dark:bg-rose-950/30 dark:ring-rose-900/40",
  },
  {
    id: "ayran",
    name: "Ayran Kalkanı",
    emoji: "🥛",
    tagline: "Sersemliği savuşturur",
    result: "Her oyunun süresine 3 saniye ekler",
    accent: "from-cyan-400 to-indigo-500",
    selected:
      "border-cyan-400 bg-cyan-50 ring-4 ring-cyan-200/60 dark:bg-cyan-950/30 dark:ring-cyan-900/40",
  },
];

const GAME_OPTIONS: GameOption[] = [
  {
    id: "hunger",
    name: "Açlık Canavarı",
    emoji: "👹",
    type: "Refleks",
    duration: "12–15 sn",
    difficulty: "Orta",
    description: "Yemekleri yakala, ofis tuzaklarından uzak dur.",
    accent: "from-rose-500 to-orange-500",
    glow: "hover:border-rose-300 hover:shadow-rose-200/50 dark:hover:border-rose-700",
  },
  {
    id: "memory",
    name: "Hafıza Tepsisi",
    emoji: "🧠",
    type: "Hafıza",
    duration: "20–23 sn",
    difficulty: "Orta",
    description: "Kapalı kartlardaki dört yemek çiftini eşleştir.",
    accent: "from-violet-500 to-indigo-500",
    glow: "hover:border-violet-300 hover:shadow-violet-200/50 dark:hover:border-violet-700",
  },
  {
    id: "tower",
    name: "Döner Kulesi",
    emoji: "🥙",
    type: "Zamanlama",
    duration: "18–21 sn",
    difficulty: "Zor",
    description: "Dokuz katlık kuleyi tamamla; Döner Zırhı +1 can verir.",
    accent: "from-orange-500 to-amber-400",
    glow: "hover:border-orange-300 hover:shadow-orange-200/50 dark:hover:border-orange-700",
  },
];

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const GAME_SOUND_STORAGE_KEY = "ete-game-sound-enabled";

const BossBattleModal: React.FC<BossBattleModalProps> = ({
  onDismiss,
  onStart,
}) => {
  const [selectedBoost, setSelectedBoost] = useState<Boost | null>(null);
  const [selectedGame, setSelectedGame] = useState<MiniGameId | null>(null);
  const [phase, setPhase] = useState<"boost" | "game-select" | "game">(
    "boost",
  );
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
    if (selectedBoost && phase === "boost") {
      startButtonRef.current?.focus({ preventScroll: true });
    } else if (phase === "game-select") {
      firstGameButtonRef.current?.focus({ preventScroll: true });
    }
  }, [phase, selectedBoost]);

  const selectBoost = (boost: Boost) => {
    setSelectedBoost(boost);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    confetti({
      particleCount: 35,
      spread: 65,
      startVelocity: 24,
      origin: { x: 0.42, y: 0.55 },
      colors: ["#6366f1", "#8b5cf6", "#f59e0b", "#f43f5e"],
      zIndex: 1400,
      disableForReducedMotion: true,
    });
    confetti({
      particleCount: 35,
      spread: 65,
      startVelocity: 24,
      origin: { x: 0.58, y: 0.55 },
      colors: ["#6366f1", "#8b5cf6", "#06b6d4", "#f59e0b"],
      zIndex: 1400,
      disableForReducedMotion: true,
    });
  };

  const selectGame = (gameId: MiniGameId) => {
    setSelectedGame(gameId);
    setPhase("game");
  };

  const chooseAnotherGame = () => {
    setSelectedGame(null);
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

  const activeGame = GAME_OPTIONS.find((game) => game.id === selectedGame);

  const phaseContent = {
    boost: {
      eyebrow: "Bölüm 01 · Hazırlık",
      title: "Mesaiye karşı ekipmanını seç.",
      description:
        "Üç güçlendirmeden birini kuşan; ardından oynayacağın görevi belirle.",
      emoji: "⚔️",
    },
    "game-select": {
      eyebrow: "Bölüm 02 · Görev Seçimi",
      title: "Bugünkü mini görevini seç.",
      description:
        "Refleks, hafıza veya zamanlama: üç oyundan biriyle mesai modunu aç.",
      emoji: "🎮",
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
                    label: "Buff seç",
                    state: phase === "boost" ? "active" : "done",
                  },
                  {
                    label: "Oyun seç",
                    state:
                      phase === "game-select"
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

          {phase === "boost" ? (
            <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-6">
              <div className="relative grid gap-3 sm:grid-cols-3">
                {BOOSTS.map((boost) => {
                  const isSelected = selectedBoost?.id === boost.id;
                  return (
                    <button
                      key={boost.id}
                      type="button"
                      onClick={() => selectBoost(boost)}
                      aria-pressed={isSelected}
                      className={`group relative overflow-hidden rounded-2xl border-2 p-4 text-left transition duration-200 focus:outline-none focus:ring-4 focus:ring-indigo-300/60 dark:focus:ring-indigo-700/60 ${
                        isSelected
                          ? boost.selected
                          : "border-slate-100 bg-white hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg dark:border-zinc-700 dark:bg-zinc-800 dark:hover:border-indigo-700"
                      }`}
                    >
                      <span
                        className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${boost.accent} text-2xl shadow-lg transition-transform group-hover:rotate-3 group-hover:scale-105`}
                      >
                        {boost.emoji}
                      </span>
                      <span className="block text-sm font-black text-slate-900 dark:text-white sm:text-base">
                        {boost.name}
                      </span>
                      <span className="mt-1 block text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                        {boost.tagline}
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

              <div
                aria-live="polite"
                className={`relative mt-5 overflow-hidden transition-all duration-300 ${
                  selectedBoost
                    ? "max-h-[28rem] translate-y-0 opacity-100"
                    : "max-h-0 translate-y-2 opacity-0"
                }`}
              >
                {selectedBoost && (
                  <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 p-1 shadow-2xl shadow-indigo-950/20 dark:border-white/10">
                    <div
                      className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${selectedBoost.accent}`}
                    />
                    <div className="relative p-4 sm:p-5">
                      <div className="flex items-center gap-4">
                        <div
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedBoost.accent} text-3xl shadow-lg shadow-black/30`}
                        >
                          {selectedBoost.emoji}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-300">
                              Seçili ekipman
                            </p>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/20">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                              Hazır
                            </span>
                          </div>
                          <p className="mt-1 truncate text-lg font-black text-white">
                            {selectedBoost.name}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-400">
                            {selectedBoost.tagline}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.04] p-3.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                          <Sparkles className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-500">
                            Ekipman etkisi
                          </p>
                          <p className="mt-0.5 text-xs font-bold leading-relaxed text-slate-200 sm:text-sm">
                            {selectedBoost.result}
                          </p>
                        </div>
                      </div>

                      <button
                        ref={startButtonRef}
                        type="button"
                        onClick={() => setPhase("game-select")}
                        className="group relative mt-4 w-full overflow-hidden rounded-2xl border border-indigo-400/30 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 p-[1px] text-left shadow-xl shadow-indigo-950/40 transition duration-300 hover:-translate-y-0.5 hover:shadow-indigo-500/25 focus:outline-none focus:ring-4 focus:ring-indigo-400/50 active:translate-y-0 motion-reduce:transform-none"
                      >
                        <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full motion-reduce:hidden" />
                        <span className="relative flex items-center gap-3 rounded-[15px] bg-slate-950/35 px-3.5 py-3 backdrop-blur-sm sm:gap-4 sm:px-4">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white shadow-inner transition duration-300 group-hover:rotate-3 group-hover:scale-105 motion-reduce:transform-none">
                            <Gamepad2 className="h-5 w-5" />
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-indigo-100">
                                Sonraki adım
                              </span>
                              <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-0.5 text-[8px] font-black uppercase tracking-wider text-emerald-200">
                                3 görev hazır
                              </span>
                            </span>
                            <span className="mt-1 block truncate text-sm font-black text-white sm:text-base">
                              Oyun arenasını seç
                            </span>
                          </span>

                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-indigo-700 shadow-lg shadow-indigo-950/20 transition duration-300 group-hover:translate-x-1 group-hover:scale-105 motion-reduce:transform-none">
                            <ArrowRight className="h-5 w-5" />
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {!selectedBoost && (
                <p className="mt-4 text-center text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                  Bir güçlendirme kartı seçerek savaşa hazırlan
                </p>
              )}
            </div>
          ) : phase === "game-select" && selectedBoost ? (
            <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8 sm:pt-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setPhase("boost")}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-indigo-300"
                >
                  <ArrowLeft className="h-4 w-4" /> Buff'a Dön
                </button>
                <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-[10px] font-black text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
                  {selectedBoost.emoji} {selectedBoost.name}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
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
            </div>
          ) : phase === "game" && selectedBoost && selectedGame ? (
            selectedGame === "hunger" ? (
              <HungerBossGame
                boostId={selectedBoost.id}
                soundEnabled={soundEnabled}
                onToggleSound={toggleSound}
                onChooseGame={chooseAnotherGame}
                onGoToOrder={onStart}
              />
            ) : selectedGame === "memory" ? (
              <MemoryTrayGame
                boostId={selectedBoost.id}
                soundEnabled={soundEnabled}
                onToggleSound={toggleSound}
                onChooseGame={chooseAnotherGame}
                onGoToOrder={onStart}
              />
            ) : (
              <DonerTowerGame
                boostId={selectedBoost.id}
                soundEnabled={soundEnabled}
                onToggleSound={toggleSound}
                onChooseGame={chooseAnotherGame}
                onGoToOrder={onStart}
              />
            )
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default BossBattleModal;
