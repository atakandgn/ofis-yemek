import React, { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { ArrowLeft, ArrowRight, Pause, Play, Snowflake } from "lucide-react";
import GameSoundButton from "./GameSoundButton";
import MiniGameResult from "./MiniGameResult";
import type { MiniGameProps } from "./gameTypes";
import { createSeededRandom } from "./gameTypes";
import { useGameFeedback } from "./useGameFeedback";
import { useGameScoreSubmission } from "./useGameScoreSubmission";
import { createCourierRun, courierObstaclePose, courierSpeedAt, freezeCourierTraffic, moveCourier, ROUTE_LENGTH, ROUTE_SECONDS, type CourierRun } from "./courierRules";

const CourierScene = lazy(() => import("./CourierScene"));
class SceneBoundary extends Component<{ children: React.ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}
function snapshot(run: CourierRun) {
  const upcoming = run.obstacles.find((obstacle) => {
    const ahead = courierObstaclePose(obstacle, run.routeTime).distance - run.distance;
    return !obstacle.resolved && ["pedestrian", "oncoming"].includes(obstacle.kind) && ahead > 0 && ahead < 85;
  });
  return {
    phase: run.phase, paused: run.paused, countdown: Math.max(1, 4 - Math.floor(run.phaseTime)),
    score: run.score, distance: run.distance, shield: run.shield,
    freezeAvailable: run.freezeAvailable, frozen: run.freezeRemaining > 0,
    remaining: Math.ceil((ROUTE_SECONDS - run.routeTime) / (run.boostId === "focus" ? 0.8 : 1)),
    delivered: run.phaseTime >= 2.4,
    speed: run.phase === "playing" && !run.paused && run.freezeRemaining <= 0 ? Math.round(courierSpeedAt(run.routeTime) * 3.6 * (run.boostId === "focus" ? 0.8 : 1)) : 0,
    stage: run.routeTime < 18 ? "ŞEHİR İÇİ" : run.routeTime < 38 ? "YOĞUN TRAFİK" : "YOĞUN SAAT",
    agility: Math.ceil(run.agilityRemaining), streak: run.streak, collected: run.collected,
    warning: upcoming?.kind === "pedestrian" ? "🚶 Yaya geçidi — dikkat!" : upcoming?.kind === "oncoming" ? "🚘 Karşıdan araç geliyor!" : null,
  };
}

function CourierRunGame({ onRetry, ...props }: MiniGameProps & { onRetry: () => void }) {
  const { boostId, soundEnabled, onToggleSound, onChooseGame, onGoToOrder, challenge } = props;
  const challengeMode = Boolean(challenge);
  const challengeStartsAt = challenge?.startsAt ?? null;
  const challengeSeed = challenge?.seed ?? null;
  const challengeFinishRef = useRef(challenge?.onFinish);
  challengeFinishRef.current = challenge?.onFinish;
  const [run] = useState(() => createCourierRun(
    boostId,
    challengeSeed === null ? Math.random : createSeededRandom(challengeSeed),
  ));
  const [view, setView] = useState(() => snapshot(run));
  const [supported, setSupported] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [feedback, setFeedback] = useState("Trafiği oku, güçleri topla, paketi teslim et!");
  const [pickupNotice, setPickupNotice] = useState<{ label: string; until: number } | null>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const touchRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const submittedRef = useRef(false);
  const { triggerDamage, playSuccess } = useGameFeedback(soundEnabled, "courier", view.phase === "playing" && !view.paused && !failed);
  const { submission, submit, retry } = useGameScoreSubmission("courier", boostId);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const changed = () => setReducedMotion(preference.matches);
    changed();
    preference.addEventListener("change", changed);
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      setSupported(Boolean(context));
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch { setSupported(false); }
    return () => preference.removeEventListener("change", changed);
  }, []);
  const refresh = useCallback(() => setView(snapshot(run)), [run]);
  const pause = useCallback(() => {
    if (challengeMode) return;
    run.paused = true;
    run.accumulator = 0;
    touchRef.current = null;
    refresh();
  }, [challengeMode, run, refresh]);
  const resume = () => {
    if (document.hidden || !document.hasFocus()) return;
    run.paused = false;
    run.accumulator = 0;
    refresh();
    arenaRef.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    const visibility = () => { if (document.hidden) pause(); };
    if (document.hidden) pause();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", pause);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", pause);
    };
  }, [pause]);
  const onReady = useCallback(() => {
    if (run.phase === "loading") {
      run.phase = "ready";
      run.phaseTime = challengeStartsAt
        ? Math.max(
            -(Math.max(0, Date.parse(challengeStartsAt) - Date.now()) / 1000),
            Math.max(0, (Date.now() - Date.parse(challengeStartsAt)) / 1000),
          )
        : 0;
      refresh();
      arenaRef.current?.focus({ preventScroll: true });
    }
  }, [challengeStartsAt, run, refresh]);
  const onSceneError = useCallback(() => { run.paused = true; setFailed(true); }, [run]);
  const onTick = useCallback(() => {
    for (const event of run.events.splice(0)) {
      if (event === "shield") { triggerDamage(true); setFeedback("🛡️ Zırh çarpışmayı kurtardı! Artık dikkatli ol."); }
      if (event === "crash") { triggerDamage(false); setFeedback("Çarpışma! Teslimat başarısız."); }
      if (event === "freeze") { playSuccess(); setFeedback("❄️ Trafik 3 saniye dondu. Güvenli şeride geç!"); }
      if (event === "arrival") { playSuccess(); setFeedback("Adrese ulaştın! Paket teslim ediliyor…"); }
      if (event.startsWith("pickup-")) {
        const label = event === "pickup-shield" ? "🛡️ KALKAN KAZANDIN!" : event === "pickup-freeze" ? "❄️ DONDURMA YÜKLENDİ!" : "⚡ ÇEVİKLİK · 6 SANİYE!";
        playSuccess();
        setFeedback(event === "pickup-agility" ? "Şerit geçişleri 6 saniye boyunca iki kat hızlı!" : event === "pickup-freeze" ? "Boşluk tuşuyla veya Dondur düğmesiyle kullan." : "Yeni kalkanın bir çarpışmadan korur.");
        setPickupNotice({ label, until: run.phaseTime + 1.6 });
      }
      if (event === "streak") { playSuccess(); setFeedback(`🔥 ${run.streak} engellik seri! Tempoyu koru.`); }
      if (event === "finished" && !submittedRef.current) {
        submittedRef.current = true;
        if (challengeMode) challengeFinishRef.current?.(run.score);
        else void submit(run.score);
        if (run.won) {
          playSuccess();
          if (!reducedMotion) confetti({ particleCount: 90, spread: 80, origin: { x: 0.5, y: 0.6 }, zIndex: 1400, disableForReducedMotion: true });
        }
      }
    }
    refresh();
  }, [challengeMode, run, triggerDamage, playSuccess, submit, reducedMotion, refresh]);
  const move = (direction: -1 | 1) => { moveCourier(run, direction); arenaRef.current?.focus({ preventScroll: true }); };
  const freeze = () => { freezeCourierTraffic(run); refresh(); arenaRef.current?.focus({ preventScroll: true }); };
  const progress = Math.min(100, Math.floor(view.distance / ROUTE_LENGTH * 100));
  const playing = view.phase === "playing" && !view.paused;

  if (failed || supported === false) return <div className="p-8 text-center text-slate-700 dark:text-slate-200" role="alert">
    <p className="text-xl font-black">3D oyun açılamadı</p>
    <p className="mt-3 text-sm">WebGL2 desteği veya grafik bağlantısı kullanılamıyor. Donanım hızlandırmasını kontrol edip tekrar deneyebilirsin.</p>
    <div className="mt-5 flex justify-center gap-3">
      <button type="button" onClick={onRetry} className="rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white">Tekrar dene</button>
      <button type="button" onClick={onChooseGame} className="rounded-xl border px-4 py-3 font-bold">Diğer oyunlar</button>
    </div>
  </div>;
  if (view.phase === "result" && challengeMode) return <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/20"><span className="text-4xl">🛵</span><h3 className="mt-2 text-xl font-black">Skorun: {view.score}</h3><p className="mt-1 text-sm">Rakip skoru: {challenge?.opponentScore ?? "Oynuyor"}</p></div>;
  if (view.phase === "result") return <MiniGameResult
    emoji={run.won ? "🏁" : "🚧"} title={run.won ? "Teslim edildi!" : "Teslimat başarısız"}
    message={run.won ? "Adrese ulaştın; yemek sıcak, müşteri mutlu. Harika sürüş!" : "Motor engele çarptı. Yeni bir rotada tekrar deneyebilirsin."}
    stats={[{ label: "Ham Puan", value: view.score, tone: "emerald" }, { label: "En iyi seri", value: run.bestStreak, tone: "indigo" }, { label: "Toplanan güç", value: run.collected, tone: "amber" }]}
    boostId={boostId} submission={submission} onRetryScore={retry} onRetry={onRetry} onChooseGame={onChooseGame} onGoToOrder={onGoToOrder}
  />;

  return <div className="px-4 pb-5 pt-3 sm:px-7">
    <div className="mb-3 flex items-center justify-between gap-2">
      <div><p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Foody Express · {view.stage}</p><p className="text-sm font-bold text-slate-700 dark:text-slate-200">Trafiği aş. Gücünü topla. Teslim et.</p></div>
      <div className="flex gap-2"><GameSoundButton enabled={soundEnabled} onToggle={onToggleSound} /><button type="button" aria-label="Oyunu duraklat" onClick={pause} className="rounded-lg border border-slate-300 p-2 text-slate-600 dark:text-slate-200"><Pause size={16} /></button></div>
    </div>
    <div className="mb-3 grid grid-cols-4 gap-2 text-center">
      {[{ label: "km/sa", value: view.speed }, { label: "Sürüş", value: `${view.remaining} sn` }, { label: "Puan", value: view.score }, { label: "Seri", value: `🔥 ${view.streak}` }].map(({ label, value }) => <div key={label} className="rounded-xl border border-emerald-100 bg-emerald-50 p-2 dark:border-emerald-900 dark:bg-emerald-950/30"><p className="text-lg font-black tabular-nums text-slate-800 dark:text-white">{value}</p><p className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">{label}</p></div>)}
    </div>
    <div ref={arenaRef} tabIndex={0} role="group"
      aria-label="Kurye sürüş alanı. Sağ ve sol oklarla şerit değiştir. Dondurma gücü için boşluk tuşuna bas."
      className="relative overflow-hidden rounded-2xl border-2 border-emerald-300 bg-sky-100 outline-none focus-visible:ring-4 focus-visible:ring-emerald-300"
      style={{ height: "clamp(300px, 48dvh, 520px)", touchAction: "none" }}
      onKeyDown={(event) => {
        if (["ArrowLeft", "ArrowRight", " "].includes(event.key)) {
          event.preventDefault();
          if (event.repeat) return;
          if (event.key === "ArrowLeft") move(-1);
          else if (event.key === "ArrowRight") move(1);
          else freeze();
        }
      }}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" || !playing) return;
        touchRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerUp={(event) => {
        const touch = touchRef.current;
        touchRef.current = null;
        if (!touch || touch.id !== event.pointerId) return;
        const dx = event.clientX - touch.x;
        if (Math.abs(dx) >= 24 && Math.abs(dx) > Math.abs(event.clientY - touch.y)) move(dx > 0 ? 1 : -1);
      }}
      onPointerCancel={() => { touchRef.current = null; }}
    >
      {supported && <SceneBoundary onError={onSceneError}><Suspense fallback={null}><CourierScene run={run} onReady={onReady} onTick={onTick} onContextLost={onSceneError} reducedMotion={reducedMotion} /></Suspense></SceneBoundary>}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap justify-between gap-2 text-[10px] font-black">
        <span className="rounded-full bg-slate-950/75 px-3 py-2 text-white">📍 TESLİMAT ADRESİ · %{progress}</span>
        {view.shield && <span className="rounded-full bg-cyan-100 px-3 py-2 text-cyan-900">🛡️ Zırh hazır</span>}
        {view.frozen && <span className="rounded-full bg-cyan-100 px-3 py-2 text-cyan-900">❄️ Trafik dondu</span>}
        {view.agility > 0 && <span className="rounded-full bg-violet-600 px-3 py-2 text-white">⚡ Çeviklik · {view.agility} sn</span>}
      </div>
      {playing && view.warning && <div role="status" className="pointer-events-none absolute inset-x-4 bottom-4 rounded-xl bg-amber-300/95 px-3 py-2 text-center text-xs font-black text-amber-950">{view.warning}</div>}
      {playing && pickupNotice && run.phaseTime < pickupNotice.until && <div role="status" className="pointer-events-none absolute left-1/2 top-20 w-max max-w-[90%] -translate-x-1/2 rounded-xl border border-white/50 bg-violet-700/95 px-3 py-2 text-center text-sm font-black text-white shadow-xl">{pickupNotice.label}</div>}
      {view.frozen && <div className="pointer-events-none absolute inset-0 rounded-2xl border-4 border-cyan-300 bg-cyan-300/10" />}
      {(view.phase === "loading" || view.phase === "ready" || view.paused || view.phase === "crashed" || view.phase === "delivering") && <div className={`absolute inset-0 flex flex-col items-center justify-center p-5 text-center ${view.phase === "delivering" ? "pointer-events-none bg-transparent" : "bg-slate-950/60 backdrop-blur-sm"}`}>
        {view.paused ? <><p className="text-3xl font-black text-white">Mola verildi</p><button type="button" onClick={resume} className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 font-black text-white"><Play size={18} /> Devam et</button></>
          : view.phase === "loading" ? <p className="text-lg font-black text-white" role="status">3D şehir hazırlanıyor…</p>
          : view.phase === "ready" ? <div role="status" aria-live="polite" aria-atomic="true"><p key={view.countdown} className="text-6xl font-black text-white sm:text-7xl">{view.countdown === 4 ? "HAZIR" : view.countdown}</p><p className="mt-5 text-sm font-bold text-emerald-200">← → Trafikten kaç · Parlayan güçleri topla!</p></div>
          : view.phase === "crashed" ? <div role="status"><p className="text-5xl">🚧</p><p className="mt-3 text-3xl font-black text-rose-200">ÇARPIŞMA!</p><p className="mt-2 font-bold text-white">Teslimat başarısız</p></div>
          : <div role="status" className="absolute inset-x-4 bottom-5 rounded-2xl bg-emerald-900/90 p-4 text-white"><p className="text-2xl font-black">{view.delivered ? "✓ TESLİM EDİLDİ!" : "📦 Adrese ulaştın!"}</p><p className="mt-1 text-sm">{view.delivered ? "Afiyet olsun!" : "Paket müşteriye teslim ediliyor…"}</p></div>}
      </div>}
    </div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-700"><div className="h-full bg-emerald-500" style={{ width: `${progress}%` }} /></div>
    <p role="status" className="mt-2 min-h-8 text-center text-xs font-bold text-emerald-700 dark:text-emerald-300">{!view.frozen && feedback.startsWith("❄️") ? "Yol yeniden açıldı. Engellere dikkat!" : feedback}</p>
    <div className="mt-2 flex gap-3">
      <button type="button" aria-label="Sol şeride geç" disabled={!playing} onClick={() => move(-1)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-black text-white disabled:opacity-40"><ArrowLeft size={22} /> Sol</button>
      <button type="button" disabled={!playing || !view.freezeAvailable || view.frozen} onClick={freeze} className="flex items-center gap-1 rounded-xl bg-cyan-600 px-3 py-3 text-xs font-black text-white disabled:opacity-40"><Snowflake size={20} /> {view.freezeAvailable ? "Dondur · 3 sn" : "Güç topla"}</button>
      <button type="button" aria-label="Sağ şeride geç" disabled={!playing} onClick={() => move(1)} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 font-black text-white disabled:opacity-40">Sağ <ArrowRight size={22} /></button>
    </div>
    <p className="mt-3 text-center text-[10px] font-semibold text-slate-500 dark:text-slate-400">🛡️ Kalkan · ❄️ Dondurma yükü · ⚡ 6 sn hızlı şerit geçişi</p>
    <div className="mt-3 flex items-center justify-between gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
      <span>{boostId === "focus" ? "Odak: %20 yavaş sürüş · %20 puan bonusu" : boostId === "doner" ? "Döner: ilk çarpışmada koruma" : "Ayran: boşluk tuşuyla trafiği dondur"}</span>
      <button type="button" onClick={onGoToOrder} className="shrink-0 rounded-lg px-3 py-2 font-bold hover:bg-slate-100 dark:hover:bg-zinc-800">Oyunu Geç</button>
    </div>
  </div>;
}

export default function CourierRouteGame(props: MiniGameProps) {
  const [attempt, setAttempt] = useState(0);
  return <CourierRunGame key={`${props.boostId}:${attempt}`} {...props} onRetry={() => setAttempt((value) => value + 1)} />;
}
