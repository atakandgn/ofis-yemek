import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom";
import { Gamepad2, LoaderCircle, Swords, Trophy, Users, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import type { ChallengeGameId, ChallengeListResponse, GameChallenge } from "../../types";
import { challengeService } from "../../services/challengeService";
import { haliSahaService, type HaliSahaState } from "../../services/haliSahaService";
import {
  CHALLENGE_GAME_CATALOG,
  HALISAHA_GAME,
  ONLINE_LAUNCHER_GAMES,
  SCORE_DUEL_GAME_IDS,
  type LauncherGameId,
} from "../games/gameCatalog";
import type { HaliSahaLaunch } from "../games/halisaha/HaliSahaApp";
import type { MiniGameProps } from "../games/gameTypes";
import { useActivationKeyGuard } from "../ui/useActivationKeyGuard";

const GAME_COMPONENTS: Record<ChallengeGameId, React.LazyExoticComponent<React.ComponentType<MiniGameProps>>> = {
  hunger: lazy(() => import("../HungerBossGame")),
  memory: lazy(() => import("../games/MemoryTrayGame")),
  tower: lazy(() => import("../games/DonerTowerGame")),
  courier: lazy(() => import("../games/CourierRouteGame")),
  packing: lazy(() => import("../games/PackingBeltGame")),
  detective: lazy(() => import("../games/MenuDetectiveGame")),
  headball: lazy(() => import("../games/HeadBallGame")),
};

/** Halı Saha tam ekran oyunu (Phaser) ayrı pakette, yalnızca açılınca yüklenir. */
const HaliSahaApp = lazy(() => import("../games/halisaha/HaliSahaApp"));
const HALISAHA_JOIN_KEY = "halisaha:join";

interface ChallengeCenterProps {
  refreshKey: number;
}

type ChallengeUser = ChallengeListResponse["users"][number];

interface OpponentComboboxProps {
  id: string;
  users: ChallengeUser[];
  value: string;
  onChange: (userId: string) => void;
}

const OpponentCombobox: React.FC<OpponentComboboxProps> = ({ id, users, value, onChange }) => {
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listId = `${id}-list`;

  const selected = users.find((u) => String(u.id) === value) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    if (!q) return users;
    return users.filter((u) => u.username.toLocaleLowerCase("tr").includes(q));
  }, [users, query]);

  useEffect(() => setActiveIndex(0), [query]);

  // Dışarı tıklanınca listeyi kapat
  useEffect(() => {
    if (!listOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setListOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [listOpen]);

  const choose = (u: ChallengeUser) => {
    onChange(String(u.id));
    setQuery("");
    setListOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!listOpen) setListOpen(true);
        else setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
        if (listOpen && filtered[activeIndex]) {
          event.preventDefault();
          choose(filtered[activeIndex]);
        }
        break;
      case "Escape":
        if (listOpen) {
          event.stopPropagation(); // diyalogu kapatmasın
          setListOpen(false);
          setQuery("");
        }
        break;
    }
  };

  return (
    <div ref={wrapperRef} className="relative mt-2">
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-expanded={listOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={listOpen && filtered[activeIndex] ? `${listId}-${filtered[activeIndex].id}` : undefined}
        value={listOpen ? query : selected?.username ?? ""}
        placeholder={selected?.username ?? "Ekip arkadaşını ara…"}
        onFocus={() => setListOpen(true)}
        onClick={() => setListOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setListOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-bold text-slate-900 outline-none placeholder:text-slate-400 focus:border-rose-500 focus:ring-4 focus:ring-rose-100 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white dark:focus:ring-rose-950"
      />
      {listOpen && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-zinc-700 dark:bg-zinc-800"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2.5 text-xs font-semibold text-slate-500 dark:text-zinc-400">Eşleşen kullanıcı yok</li>
          ) : (
            filtered.map((u, index) => (
              <li
                key={u.id}
                id={`${listId}-${u.id}`}
                role="option"
                aria-selected={String(u.id) === value}
                onMouseDown={(event) => event.preventDefault()} // input odağı kaybetmesin
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(u)}
                className={`cursor-pointer px-3 py-2.5 text-sm font-bold ${index === activeIndex ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-200" : ""
                  } ${String(u.id) === value ? "underline" : ""}`}
              >
                {u.username}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};

const ChallengeCenter: React.FC<ChallengeCenterProps> = ({ refreshKey }) => {
  const { user, token } = useAuth();
  const [data, setData] = useState<ChallengeListResponse>({ users: [], challenges: [] });
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedGameId, setSelectedGameId] = useState<LauncherGameId>("tower");
  // Halı Saha: davet edilecekler, açık oyun, bekleyen davetler
  const [arenaInvitees, setArenaInvitees] = useState<number[]>([]);
  const [arena, setArena] = useState<HaliSahaLaunch | null>(null);
  const [haliSaha, setHaliSaha] = useState<HaliSahaState>({ invites: [], lobbyCode: null });
  const promptedInviteId = useRef<number | null>(null);
  const arenaOpenRef = useRef(false);
  arenaOpenRef.current = arena !== null;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"launcher" | "room">("launcher");
  const [focusedChallengeId, setFocusedChallengeId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const promptedChallengeId = useRef<number | null>(null);
  const focusedChallengeIdRef = useRef<number | null>(null);
  const lastActiveStatusRef = useRef<GameChallenge["status"] | null>(null);
  focusedChallengeIdRef.current = focusedChallengeId;

  const loadHaliSaha = async () => {
    if (!token) return;
    try {
      const next = await haliSahaService.state(token);
      setHaliSaha(next);
      const newest = next.invites[0];
      // Kafa Topu davetindeki gibi: yeni Halı Saha daveti gelince pencere kendiliğinden açılır.
      if (newest && promptedInviteId.current !== newest.id) {
        promptedInviteId.current = newest.id;
        if (!arenaOpenRef.current) setOpen(true);
      }
    } catch (loadError) {
      console.error("Halı Saha davetleri yüklenemedi:", loadError);
    }
  };

  const openArena = (launch: HaliSahaLaunch) => {
    setOpen(false);
    setArena(launch);
    setArenaInvitees([]);
  };

  const declineHaliSaha = async (inviteId: number) => {
    if (!token) return;
    try {
      await haliSahaService.decline(token, inviteId);
    } catch (declineError) {
      setError(declineError instanceof Error ? declineError.message : "Davet reddedilemedi");
    }
    await loadHaliSaha();
  };

  const load = async () => {
    if (!token) return;
    void loadHaliSaha();
    try {
      const next = await challengeService.list(token);
      setData(next);
      const active = next.challenges.find((challenge) => ["pending", "ready", "playing"].includes(challenge.status));
      if (active) {
        const shouldOpenRoom =
          focusedChallengeIdRef.current !== active.id ||
          lastActiveStatusRef.current !== active.status;
        setFocusedChallengeId(active.id);
        setView("room");
        if (shouldOpenRoom) setOpen(true);
        lastActiveStatusRef.current = active.status;
      } else if (focusedChallengeId === null) {
        const recent = next.challenges.find((challenge) => challenge.status === "completed");
        if (recent) setFocusedChallengeId(recent.id);
      }
      const incoming = next.challenges.find(
        (challenge) => challenge.status === "pending" && challenge.opponent.id === user?.id,
      );
      if (incoming && promptedChallengeId.current !== incoming.id) {
        promptedChallengeId.current = incoming.id;
        setView("room");
        setOpen(true);
      }
    } catch (loadError) {
      console.error("Meydan okumalar yüklenemedi:", loadError);
    }
  };

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 2500);
    return () => window.clearInterval(interval);
  }, [token, user?.id, refreshKey]);

  const activeChallenge = useMemo(
    () => data.challenges.find((challenge) => ["pending", "ready", "playing"].includes(challenge.status)) ?? null,
    [data.challenges],
  );
  const latestFinished = useMemo(
    () => data.challenges.find((challenge) => ["completed", "declined", "cancelled", "expired"].includes(challenge.status)) ?? null,
    [data.challenges],
  );
  const currentChallenge = activeChallenge ?? (
    open && view === "room" && focusedChallengeId !== null
      ? data.challenges.find((challenge) => challenge.id === focusedChallengeId) ?? null
      : null
  );
  const opponent = currentChallenge
    ? currentChallenge.challenger.id === user?.id
      ? currentChallenge.opponent
      : currentChallenge.challenger
    : null;
  const isIncoming = Boolean(currentChallenge && currentChallenge.opponent.id === user?.id && currentChallenge.status === "pending");
  const viewerReady = currentChallenge
    ? currentChallenge.challenger.id === user?.id
      ? currentChallenge.challenger.ready
      : currentChallenge.opponent.ready
    : false;
  const opponentReady = currentChallenge
    ? currentChallenge.challenger.id === user?.id
      ? currentChallenge.opponent.ready
      : currentChallenge.challenger.ready
    : false;
  // Kafa Topu bitince oyundaki maç sonu ekranı, oyuncu "Geç" düğmesine basana kadar kalır
  // (süreyle ya da klavyeyle kendiliğinden kapanmaz).
  const [headballOutroId, setHeadballOutroId] = useState<number | null>(null);
  const [headballOutroDoneId, setHeadballOutroDoneId] = useState<number | null>(null);
  // Maç OYNANIRKEN işaretlenir ve bu, efekt değil render sırasında yapılır. Böylece durum "completed"a
  // döndüğü ilk render'da da oyun ekranda kalır. (Efektle yapıldığında oyun o render'da bir anlığına
  // kaldırılıp sıfırdan yükleniyor, biten maça bağlanamayınca maç sonu ekranı hiç çıkmıyordu.)
  if (
    currentChallenge?.gameId === "headball" &&
    currentChallenge.status === "playing" &&
    headballOutroId !== currentChallenge.id
  ) {
    setHeadballOutroId(currentChallenge.id);
  }
  const showingHeadballOutro = Boolean(
    currentChallenge &&
      currentChallenge.status === "completed" &&
      headballOutroId === currentChallenge.id &&
      headballOutroDoneId !== currentChallenge.id,
  );
  const gameOnScreen = Boolean(open && currentChallenge && (currentChallenge.status === "playing" || showingHeadballOutro));
  // Oyun sırasında ve bittikten sonraki 3 sn Space/Enter odaktaki düğmeyi (kapat, yeni meydan okuma…) tetiklemesin.
  useActivationKeyGuard(gameOnScreen);

  // Diyalog açılınca odak içeri taşınır; dışarıdaki "Odaya dön" düğmesi odakta kalıp Space ile tetiklenmez.
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      const dialog = dialogRef.current;
      if (dialog && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const ActiveChallengeGame = currentChallenge
    ? GAME_COMPONENTS[currentChallenge.gameId]
    : null;
  const activeGame = currentChallenge ? CHALLENGE_GAME_CATALOG[currentChallenge.gameId] : null;

  const runAction = async (action: () => Promise<GameChallenge>) => {
    setBusy(true);
    setError("");
    try {
      const updated = await action();
      setFocusedChallengeId(updated.id);
      await load();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "İşlem tamamlanamadı");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const createChallenge = () => {
    if (!token || !selectedUserId || selectedGameId === "halisaha") return;
    void runAction(() => challengeService.create(token, Number(selectedUserId), selectedGameId)).then(() => setView("room"));
  };

  const submitChallengeScore = async (score: number) => {
    if (!token || !currentChallenge) return;
    await runAction(() => challengeService.submitScore(token, currentChallenge.id, score));
  };

  // Davet linkiyle (?halisaha=KOD) gelindiyse giriş yapılınca doğrudan lobiye katıl.
  useEffect(() => {
    if (!user || !token) return;
    const code = sessionStorage.getItem(HALISAHA_JOIN_KEY);
    if (!code) return;
    sessionStorage.removeItem(HALISAHA_JOIN_KEY);
    openArena({ mode: "join", code });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, token]);

  if (!user || !token) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (activeChallenge) {
            setFocusedChallengeId(activeChallenge.id);
            setView("room");
          } else {
            setView("launcher");
          }
          setOpen(true);
        }}
        aria-label={currentChallenge ? "Aktif meydan okumayı aç" : "Arkadaşına meydan oku"}
        title={currentChallenge ? "Meydan okumaya dön" : "Arkadaşına meydan oku"}
        className="challenge-cta group fixed bottom-24 right-5 z-[900] flex h-14 items-center gap-3 rounded-2xl border border-white/70 bg-gradient-to-r from-rose-600 via-red-600 to-orange-500 px-4 text-white shadow-[0_12px_36px_rgb(var(--c-rose-600)/0.42)] outline-none transition duration-300 hover:-translate-y-1 hover:scale-[1.035] hover:shadow-[0_16px_44px_rgba(225,29,72,0.55)] focus-visible:ring-4 focus-visible:ring-rose-300 active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none sm:right-6 sm:px-5"
      >
        <span aria-hidden="true" className="challenge-cta-orbit challenge-cta-orbit-one" />
        <span aria-hidden="true" className="challenge-cta-orbit challenge-cta-orbit-two" />
        <span aria-hidden="true" className="challenge-cta-shine" />
        <span className="challenge-cta-icon relative z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 shadow-inner backdrop-blur-sm">
          {currentChallenge ? <Swords className="h-5 w-5" /> : <Gamepad2 className="h-5 w-5" />}
        </span>
        <span className="relative z-[1] hidden min-w-0 text-left sm:block">
          <span className="challenge-cta-kicker block text-[8px] font-black uppercase tracking-[0.2em] text-white/75">Foody düello</span>
          <span className="block whitespace-nowrap text-xs font-black">{currentChallenge ? "Odaya dön" : "Arkadaşına meydan oku"}</span>
        </span>
        <span aria-hidden="true" className="challenge-cta-spark challenge-cta-spark-one" />
        <span aria-hidden="true" className="challenge-cta-spark challenge-cta-spark-two" />
        {data.challenges.some((challenge) => challenge.status === "pending" && challenge.opponent.id === user.id) && (
          <span className="absolute -right-1 -top-1 z-[2] h-3.5 w-3.5 rounded-full border-2 border-white bg-amber-300 shadow-[0_0_14px_rgb(var(--c-amber-300)/0.95)]" />
        )}
      </button>

      {open && ReactDOM.createPortal(
        <div className="fixed inset-0 z-[1450] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-3 backdrop-blur-sm sm:p-6">
          <section
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="challenge-title"
            className="relative my-auto max-h-[94dvh] w-full max-w-3xl overflow-y-auto rounded-3xl outline-none border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-950 px-5 py-5 text-white dark:border-zinc-700 sm:px-7">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-rose-300">Foody düello odası</p>
                <h2 id="challenge-title" className="mt-1 text-xl font-black sm:text-2xl">
                  {currentChallenge ? "Meydan okuma" : "Arkadaşına meydan oku"}
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-300">Aynı oyun, aynı başlangıç koşulu. Skorlar bu maç için tutulur.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} disabled={currentChallenge?.status === "playing"} aria-label="Pencereyi kapat" title={currentChallenge?.status === "playing" ? "Oyun bitene kadar oda açık kalmalı" : "Pencereyi kapat"} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 text-white/75 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
                <X className="h-4 w-4" />
              </button>
            </header>

            {haliSaha.invites.length > 0 && (
              <div className="space-y-2 px-5 pt-5 sm:px-7">
                {haliSaha.invites.map((invite) => (
                  <div key={invite.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                    <span className="text-3xl">{HALISAHA_GAME.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">{invite.fromName} seni {HALISAHA_GAME.name} lobisine çağırıyor.</p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-300">Kod {invite.code} · lobide {invite.memberCount} kişi{invite.mode ? ` · ${invite.mode}` : ""}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openArena({ mode: "join", code: invite.code })} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-black text-white hover:bg-emerald-700">Kabul et</button>
                      <button type="button" onClick={() => void declineHaliSaha(invite.id)} className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-black text-slate-700 dark:border-zinc-600 dark:text-zinc-200">Reddet</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {currentChallenge ? (
              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-zinc-700 dark:bg-zinc-800/70">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 text-2xl dark:bg-orange-950/50">{activeGame?.emoji}</span>
                    <div>
                      <p className="text-sm font-black">{activeGame?.name}</p>
                      <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Rakibin: {opponent?.username}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-rose-100 px-3 py-1.5 text-[10px] font-black uppercase text-rose-700 dark:bg-rose-950/60 dark:text-rose-200">
                    {currentChallenge.status === "pending" ? "Davet bekliyor" : currentChallenge.status === "ready" ? "Oda hazır" : currentChallenge.status === "playing" ? "Oyun başladı" : currentChallenge.status === "completed" ? "Maç bitti" : "Kapandı"}
                  </span>
                </div>

                {isIncoming ? (
                  <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/20">
                    <p className="text-sm font-bold">{currentChallenge.challenger.username} seni {activeGame?.name} düellosuna çağırıyor.</p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-zinc-300">Kabul edince aynı odada buluşup hazır olabilirsiniz.</p>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <button type="button" disabled={busy} onClick={() => void runAction(() => challengeService.accept(token, currentChallenge.id))} className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-black text-white disabled:opacity-50">Kabul et</button>
                      <button type="button" disabled={busy} onClick={() => void runAction(() => challengeService.decline(token, currentChallenge.id))} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-black text-slate-700 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-200">Reddet</button>
                    </div>
                  </div>
                ) : currentChallenge.status === "pending" ? (
                  <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/20">
                    <p className="text-sm font-bold">Davet yanıt bekliyor.</p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-zinc-300">Yanıt gelmezse iki dakika içinde sona erer.</p>
                    <button type="button" disabled={busy} onClick={() => void runAction(() => challengeService.cancel(token, currentChallenge.id))} className="mt-4 rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-black text-slate-700 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-200">Daveti iptal et</button>
                  </div>
                ) : currentChallenge.status === "ready" ? (
                  <div className="mt-5 rounded-2xl border border-cyan-200 bg-cyan-50 p-4 dark:border-cyan-900/60 dark:bg-cyan-950/20">
                    <div className="flex items-center justify-between gap-3 text-sm font-bold">
                      <span>{user.username}: {viewerReady ? "Hazır" : "Hazır değil"}</span>
                      <span>{opponent?.username}: {opponentReady ? "Hazır" : "Hazır bekleniyor"}</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600 dark:text-zinc-300">İkiniz de hazır olduğunuzda ortak geri sayım başlayacak.</p>
                    <button type="button" disabled={busy || viewerReady} onClick={() => void runAction(() => challengeService.ready(token, currentChallenge.id))} className="mt-4 w-full rounded-xl bg-cyan-700 px-4 py-3 text-sm font-black text-white disabled:opacity-50">
                      {busy ? "Bekle…" : viewerReady ? "Hazır durumdasın" : "Hazırım"}
                    </button>
                  </div>
                ) : (currentChallenge.status === "playing" || showingHeadballOutro) && currentChallenge.startsAt && currentChallenge.endsAt ? (
                  <div className="mt-4">
                    <div className="mb-3 flex items-center justify-between gap-3 text-xs font-bold text-slate-600 dark:text-zinc-300">
                      <span>{user.username}: {currentChallenge.challenger.id === user.id ? currentChallenge.challenger.score ?? "Oynuyor" : currentChallenge.opponent.score ?? "Oynuyor"}</span>
                      <span>{opponent?.username}: {currentChallenge.challenger.id === user.id ? currentChallenge.opponent.score ?? "Oynuyor" : currentChallenge.challenger.score ?? "Oynuyor"}</span>
                    </div>
                    {ActiveChallengeGame && <Suspense fallback={<p role="status" className="p-8 text-center text-sm font-bold">Düello yükleniyor…</p>}>
                      <ActiveChallengeGame
                        boostId="doner"
                        soundEnabled={false}
                        onToggleSound={() => undefined}
                        onChooseGame={() => undefined}
                        onGoToOrder={() => undefined}
                        challenge={{
                          challengeId: currentChallenge.id,
                          seed: currentChallenge.seed,
                          startsAt: currentChallenge.startsAt,
                          endsAt: currentChallenge.endsAt,
                          gameId: currentChallenge.gameId,
                          opponentScore: currentChallenge.challenger.id === user.id
                            ? currentChallenge.opponent.score
                            : currentChallenge.challenger.score,
                          onFinish: (score) => void submitChallengeScore(score),
                          onExit: () => setHeadballOutroDoneId(currentChallenge.id),
                        }}
                      />
                    </Suspense>}
                  </div>
                ) : currentChallenge.status === "completed" ? (
                  <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/20">
                    <Trophy className="mx-auto h-8 w-8 text-amber-500" />
                    <h3 className="mt-2 text-lg font-black">{currentChallenge.outcome === "no-contest" ? "Maç tamamlanamadı" : currentChallenge.outcome === "draw" ? "Berabere!" : currentChallenge.outcome === "win" ? "Düelloyu kazandın!" : "Düello tamamlandı"}</h3>
                    <p className="mt-2 text-sm font-bold">{currentChallenge.challenger.username} {currentChallenge.challenger.score ?? "Terk"} – {currentChallenge.opponent.username} {currentChallenge.opponent.score ?? "Terk"}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Bu sonuç oyun ligi puanını etkilemez.</p>
                    <button type="button" onClick={() => setView("launcher")} className="mt-4 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-black text-white hover:bg-rose-700">Yeni meydan okuma</button>
                  </div>
                ) : ["declined", "cancelled", "expired"].includes(currentChallenge.status) ? (
                  <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-zinc-700 dark:bg-zinc-800/70">
                    <h3 className="text-lg font-black">{currentChallenge.status === "declined" ? "Davet reddedildi" : currentChallenge.status === "expired" ? "Davetin süresi doldu" : "Davet iptal edildi"}</h3>
                    <button type="button" onClick={() => setView("launcher")} className="mt-4 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-black text-white hover:bg-rose-700">Yeni meydan okuma</button>
                  </div>
                ) : null}

                {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
                {busy && <p role="status" className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-slate-500"><LoaderCircle className="h-4 w-4 animate-spin" /> Güncelleniyor</p>}
              </div>
            ) : (
              <div className="p-5 sm:p-7">
                <fieldset>
                  <legend className="block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-zinc-400">Çevrimiçi kapışmalar</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {ONLINE_LAUNCHER_GAMES.map((game) => (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => setSelectedGameId(game.id)}
                        aria-pressed={selectedGameId === game.id}
                        className={`relative flex min-h-[76px] items-center gap-3 overflow-hidden rounded-2xl border p-3 text-left transition ${selectedGameId === game.id ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200 dark:bg-emerald-950/30 dark:ring-emerald-900" : "border-slate-200 bg-white hover:border-emerald-300 dark:border-zinc-700 dark:bg-zinc-800"}`}
                      >
                        <span className="text-3xl">{game.emoji}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-black">{game.name}</span>
                          <span className="mt-0.5 block text-[10px] font-semibold text-slate-500 dark:text-zinc-400">{game.type} · {game.players}</span>
                        </span>
                        <span className="absolute right-2 top-2 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-white">Canlı</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="mt-4">
                  <legend className="block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-zinc-400">Skor düelloları</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {SCORE_DUEL_GAME_IDS.map((gameId) => {
                      const game = CHALLENGE_GAME_CATALOG[gameId];
                      return <button key={gameId} type="button" onClick={() => setSelectedGameId(gameId)} aria-pressed={selectedGameId === gameId} className={`flex min-h-16 items-center gap-2 rounded-xl border p-3 text-left transition ${selectedGameId === gameId ? "border-rose-500 bg-rose-50 ring-2 ring-rose-200 dark:bg-rose-950/30 dark:ring-rose-900" : "border-slate-200 bg-white hover:border-rose-300 dark:border-zinc-700 dark:bg-zinc-800"}`}><span className="text-2xl">{game.emoji}</span><span className="min-w-0"><span className="block truncate text-xs font-black">{game.name}</span><span className="mt-0.5 block text-[9px] font-semibold text-slate-500 dark:text-zinc-400">{game.type} · {game.duration}</span></span></button>;
                    })}
                  </div>
                </fieldset>

                {selectedGameId === "halisaha" ? (
                  <>
                    <label className="mt-5 block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-zinc-400" htmlFor="halisaha-invitee">Lobiye davet et <span className="font-semibold normal-case tracking-normal">(isteğe bağlı, en fazla 13 kişi)</span></label>
                    <OpponentCombobox
                      id="halisaha-invitee"
                      users={data.users.filter((candidate) => !arenaInvitees.includes(candidate.id))}
                      value=""
                      onChange={(userId) => setArenaInvitees((current) => (current.length >= 13 ? current : [...current, Number(userId)]))}
                    />
                    {arenaInvitees.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {arenaInvitees.map((id) => (
                          <li key={id} className="flex items-center gap-1 rounded-full bg-emerald-100 py-1 pl-3 pr-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                            {data.users.find((candidate) => candidate.id === id)?.username ?? "Kullanıcı"}
                            <button type="button" aria-label="Davet listesinden çıkar" onClick={() => setArenaInvitees((current) => current.filter((value) => value !== id))} className="grid h-5 w-5 place-items-center rounded-full hover:bg-emerald-200 dark:hover:bg-emerald-900">
                              <X className="h-3 w-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                      <span className="text-3xl">{HALISAHA_GAME.emoji}</span>
                      <div><p className="text-sm font-black">{HALISAHA_GAME.name}</p><p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-300">{HALISAHA_GAME.description} Davetliler 2 dakika içinde kabul edebilir; lobi kodunu ya da davet linkini de paylaşabilirsin.</p></div>
                    </div>
                    <button type="button" onClick={() => openArena(arenaInvitees.length ? { mode: "create", invite: arenaInvitees } : { mode: "menu" })} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-black text-white transition hover:bg-emerald-700">
                      <Users className="h-4 w-4" /> {arenaInvitees.length ? `Lobi kur ve davet et (${arenaInvitees.length})` : "Halı Saha'yı aç"}
                    </button>
                  </>
                ) : (
                  <>
                    <label className="mt-5 block text-xs font-black uppercase tracking-wider text-slate-500 dark:text-zinc-400" htmlFor="challenge-opponent">Rakip seç</label>
                    <OpponentCombobox
                      id="challenge-opponent"
                      users={data.users}
                      value={selectedUserId}
                      onChange={setSelectedUserId}
                    />
                    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-900/60 dark:bg-orange-950/20">
                      <span className="text-3xl">{CHALLENGE_GAME_CATALOG[selectedGameId].emoji}</span>
                      <div><p className="text-sm font-black">{CHALLENGE_GAME_CATALOG[selectedGameId].name}</p><p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-300">{CHALLENGE_GAME_CATALOG[selectedGameId].type} kapışması · {CHALLENGE_GAME_CATALOG[selectedGameId].duration}</p></div>
                    </div>
                    <button type="button" disabled={!selectedUserId || busy} onClick={createChallenge} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3.5 text-sm font-black text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45">
                      <Swords className="h-4 w-4" /> {busy ? "Davet gönderiliyor…" : "Meydan oku"}
                    </button>
                  </>
                )}
                {haliSaha.lobbyCode && !arena && (
                  <button type="button" onClick={() => openArena({ mode: "join", code: haliSaha.lobbyCode! })} className="mt-3 w-full rounded-xl border border-emerald-300 px-4 py-2.5 text-xs font-black text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30">
                    🏟️ Halı Saha lobine geri dön ({haliSaha.lobbyCode})
                  </button>
                )}
                {error && <p role="alert" className="mt-3 text-xs font-bold text-rose-600">{error}</p>}
                {!data.users.length && <p className="mt-3 text-center text-xs text-slate-500">Meydan okunabilecek başka onaylı kullanıcı yok.</p>}
                {!currentChallenge && latestFinished && <p className="mt-4 text-center text-xs text-slate-500 dark:text-zinc-400">Son meydan okuman: {latestFinished.status === "declined" ? "reddedildi" : latestFinished.status === "expired" ? "zaman aşımına uğradı" : latestFinished.status === "cancelled" ? "iptal edildi" : "tamamlandı"}.</p>}
              </div>
            )}
          </section>
        </div>,
        document.body,
      )}
      {arena && ReactDOM.createPortal(
        <Suspense fallback={<div role="status" className="fixed inset-0 z-[1600] grid place-items-center bg-[#06110b] text-sm font-black text-white">Halı Saha yükleniyor…</div>}>
          <HaliSahaApp
            token={token}
            user={{ id: user.id, username: user.username }}
            users={data.users}
            launch={arena}
            onClose={() => {
              setArena(null);
              void loadHaliSaha();
            }}
          />
        </Suspense>,
        document.body,
      )}
    </>
  );
};

export default ChallengeCenter;
