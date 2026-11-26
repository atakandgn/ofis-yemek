import React, { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "../../constants";
import { useAuth } from "../../context/AuthContext";
import type { MiniGameProps } from "./gameTypes";
import {
  BALL_RADIUS,
  FIELD_WIDTH,
  POWER_UP_DURATION,
  POWER_UP_TYPES,
  type HeadBallEvent,
  type HeadBallInput,
  type HeadBallState,
  type PowerUpType,
} from "../../src/realtime/headballRules";
import {
  INTERPOLATION_DELAY_MS,
  MAX_BUFFERED_SNAPSHOTS,
  POWER_UP_STYLE,
  drawField,
  effectLabel,
  sampleState,
  type FxItem,
  type TimedState,
} from "./headballRender";
import { useHeadBallAudio } from "./useHeadBallAudio";

interface HeadballSnapshot {
  challengeId: number;
  state: HeadBallState;
  startsAt: number;
  endsAt: number;
  serverNow: number;
  receivedAt: number;
  players: [{ id: number; username: string }, { id: number; username: string }];
}

interface GoalInfo {
  scorer: number;
  key: number;
}

interface MatchStats {
  shots: [number, number];
  powerUps: [number, number];
}

type MatchResult = "win" | "lose" | "draw";

const KICK_STYLE_TEXT: Record<string, { text: string; color: string } | undefined> = {
  drive: { text: "SERT ŞUT!", color: "#fdba74" },
  lob: { text: "AŞIRTMA!", color: "#a5f3fc" },
  volley: { text: "VOLE!", color: "#fde68a" },
};

const EMPTY_INPUT: HeadBallInput = { left: false, right: false, jump: false, kick: false };
const FX_LIFETIME_MS = 1500;
const GOAL_FALLBACK_HIDE_MS = 4500;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

const TOUCH_BUTTON =
  "grid h-14 min-w-14 touch-none select-none place-items-center rounded-2xl border border-white/15 bg-white/10 px-4 text-lg font-black text-white active:bg-white/25";

function PowerChip({ type, remaining, mine }: { type: PowerUpType; remaining: number; mine: boolean }) {
  const style = POWER_UP_STYLE[type];
  const label = effectLabel(type, mine);
  return (
    <div
      className="relative overflow-hidden rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-[11px] font-black text-white backdrop-blur-sm"
      style={{ boxShadow: `0 0 14px ${style.color}55` }}
    >
      <span aria-hidden="true" className="mr-1">{style.icon}</span>
      {label} <span className="tabular-nums text-white/70">{Math.ceil(remaining)}s</span>
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 h-[3px]"
        style={{ width: `${Math.min(100, (remaining / POWER_UP_DURATION[type]) * 100)}%`, background: style.color }}
      />
    </div>
  );
}

const HeadBallGame: React.FC<MiniGameProps> = ({ challenge }) => {
  const { user, token } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const inputRef = useRef<HeadBallInput>({ ...EMPTY_INPUT });
  const bufferRef = useRef<TimedState[]>([]);
  const ownIndexRef = useRef(0);
  const fxRef = useRef<FxItem[]>([]);
  const lastEventSeqRef = useRef<number | null>(null);
  const timersRef = useRef<Set<number>>(new Set());
  const [snapshot, setSnapshot] = useState<HeadballSnapshot | null>(null);
  const [connection, setConnection] = useState("Bağlanıyor");
  const [clockNow, setClockNow] = useState(Date.now());
  const [goalInfo, setGoalInfo] = useState<GoalInfo | null>(null);
  const [lastTenBanner, setLastTenBanner] = useState(false);
  const [finished, setFinished] = useState(false);
  const [canExit, setCanExit] = useState(false);
  const [exitRequested, setExitRequested] = useState(false);
  const statsRef = useRef<MatchStats>({ shots: [0, 0], powerUps: [0, 0] });
  const announcedSecondRef = useRef<number | null>(null);
  const endedRef = useRef(false);
  const challengeId = challenge?.challengeId;
  const audio = useHeadBallAudio();
  const onExitRef = useRef(challenge?.onExit);
  onExitRef.current = challenge?.onExit;
  const snapshotSeenRef = useRef(false);
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const sendInput = useCallback(() => {
    socketRef.current?.emit("headball:input", { ...inputRef.current });
  }, []);

  // Yalnızca değişen tuşları gönderir: tuş tekrarı (key repeat) sunucuyu boşuna meşgul etmez.
  const setKey = useCallback((key: keyof HeadBallInput, pressed: boolean) => {
    if (inputRef.current[key] === pressed) return;
    inputRef.current = { ...inputRef.current, [key]: pressed };
    sendInput();
  }, [sendInput]);

  const later = useCallback((callback: () => void, delay: number) => {
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      callback();
    }, delay);
    timersRef.current.add(timer);
  }, []);

  const shake = useCallback((amplitude: number) => {
    const stage = stageRef.current;
    if (!stage || prefersReducedMotion() || typeof stage.animate !== "function") return;
    const a = amplitude;
    stage.animate(
      [
        { transform: "translate(0,0)" },
        { transform: `translate(${-a}px, ${a * 0.5}px)` },
        { transform: `translate(${a * 0.8}px, ${-a * 0.6}px)` },
        { transform: `translate(${-a * 0.6}px, ${-a * 0.4}px)` },
        { transform: `translate(${a * 0.3}px, ${a * 0.3}px)` },
        { transform: "translate(0,0)" },
      ],
      { duration: 120 + amplitude * 28, easing: "ease-out" },
    );
  }, []);

  const celebrate = useCallback((scorer: number) => {
    setGoalInfo({ scorer, key: Date.now() });
    shake(11);
    if (prefersReducedMotion()) return;
    const colors = scorer === 0 ? ["#fb654e", "#fde047", "#ffffff"] : ["#38bdf8", "#fde047", "#ffffff"];
    const base = { colors, disableForReducedMotion: true, zIndex: 60 };
    confetti({ ...base, particleCount: 90, angle: 60, spread: 70, origin: { x: 0.02, y: 0.7 } });
    confetti({ ...base, particleCount: 90, angle: 120, spread: 70, origin: { x: 0.98, y: 0.7 } });
    later(() => confetti({ ...base, particleCount: 120, spread: 110, startVelocity: 38, origin: { x: 0.5, y: 0.45 } }), 420);
    later(() => confetti({ ...base, particleCount: 70, spread: 90, origin: { x: 0.5, y: 0.35 } }), 1100);
  }, [later, shake]);

  // Sunucu olayları: ses + görsel efektler. Çizim INTERPOLATION_DELAY_MS kadar geriden izlendiği için
  // olaylar da o kadar geciktirilerek görüntüyle eşlenir.
  const handleEvent = useCallback((event: HeadBallEvent) => {
    audioRef.current.playEvent(event);
    const born = performance.now();
    const fx = fxRef.current;
    switch (event.type) {
      case "kick": {
        const rocket = event.power === "rocket";
        if (event.player === 0 || event.player === 1) statsRef.current.shots[event.player] += 1;
        fx.push({ kind: "ring", x: event.x, y: event.y, born, color: rocket ? "#ff8a3d" : "#ffffff", size: rocket ? 95 : 56 });
        const label = KICK_STYLE_TEXT[event.style ?? ""];
        if (label) fx.push({ kind: "text", x: event.x, y: event.y - 22, born, color: label.color, size: 17, text: label.text });
        if (rocket) shake(5);
        break;
      }
      case "block":
        fx.push({ kind: "ring", x: event.x, y: event.y, born, color: "#bae6fd", size: 70 });
        fx.push({ kind: "text", x: event.x, y: event.y - 18, born, color: "#e0f2fe", size: 20, text: "🛡️ BLOK!" });
        shake(3);
        break;
      case "touch":
        fx.push({ kind: "ring", x: event.x, y: event.y, born, color: "rgba(255,255,255,0.75)", size: 30 });
        break;
      case "post":
        fx.push({ kind: "text", x: event.x, y: event.y - 14, born, color: "#fde68a", size: 20, text: "DİREK!" });
        shake(3);
        break;
      case "powerup": {
        if (!event.power) break;
        if (event.player === 0 || event.player === 1) statsRef.current.powerUps[event.player] += 1;
        const style = POWER_UP_STYLE[event.power];
        fx.push({ kind: "ring", x: event.x, y: event.y, born, color: style.color, size: 90 });
        fx.push({ kind: "text", x: event.x, y: event.y - 24, born, color: style.color, size: 22, text: `${style.icon} ${style.label}` });
        break;
      }
      case "goal":
        celebrate(event.player ?? 0);
        break;
      case "kickoff":
        setGoalInfo(null);
        break;
      default:
        break;
    }
  }, [celebrate, shake]);
  const handleEventRef = useRef(handleEvent);
  handleEventRef.current = handleEvent;

  useEffect(() => {
    if (!token || !challengeId) return;
    setConnection("Bağlanıyor");
    setSnapshot(null);
    setGoalInfo(null);
    setFinished(false);
    setCanExit(false);
    setExitRequested(false);
    setLastTenBanner(false);
    statsRef.current = { shots: [0, 0], powerUps: [0, 0] };
    announcedSecondRef.current = null;
    endedRef.current = false;
    bufferRef.current = [];
    lastEventSeqRef.current = null;
    snapshotSeenRef.current = false;
    const socket = io(new URL(API_BASE_URL).origin, {
      auth: { token },
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: Infinity,
    });
    socketRef.current = socket;
    socket.on("connect", () => {
      setConnection("Odaya katılıyor");
      socket.emit("headball:join", { challengeId }, (result: { ok: boolean; error?: string }) => {
        if (!result.ok) {
          setConnection(result.error ?? "Odaya katılınamadı");
          // Maç artık aktif değil (bitti/iptal) ve elimizde maçtan hiç görüntü yok: boş sahada
          // bekletmek yerine sonuç ekranına geç.
          if (!snapshotSeenRef.current) onExitRef.current?.();
        } else sendInput(); // yeniden bağlanınca basılı tuşları sunucuyla eşitle
      });
    });
    socket.on("headball:state", (next: Omit<HeadballSnapshot, "receivedAt">) => {
      if (next.challengeId !== challengeId) return;
      snapshotSeenRef.current = true;
      const buffer = bufferRef.current;
      buffer.push({ at: performance.now(), state: next.state });
      if (buffer.length > MAX_BUFFERED_SNAPSHOTS) buffer.splice(0, buffer.length - MAX_BUFFERED_SNAPSHOTS);

      const { events, eventSeq } = next.state;
      const lastSeq = lastEventSeqRef.current;
      if (lastSeq === null || eventSeq < lastSeq) {
        lastEventSeqRef.current = eventSeq; // odaya ilk giriş: geçmiş olayları çalma
      } else {
        lastEventSeqRef.current = eventSeq;
        for (const event of events) {
          if (event.seq > lastSeq) {
            const timer = window.setTimeout(() => {
              timersRef.current.delete(timer);
              handleEventRef.current(event);
            }, INTERPOLATION_DELAY_MS);
            timersRef.current.add(timer);
          }
        }
      }
      setSnapshot({ ...next, receivedAt: Date.now() });
      setConnection("Canlı maç");
    });
    socket.on("headball:finished", () => {
      setConnection("Maç sona erdi");
      setFinished(true);
    });
    socket.on("disconnect", () => setConnection("Bağlantı yenileniyor"));
    socket.on("connect_error", () => setConnection("Sunucuya bağlanılamadı"));
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, challengeId, sendInput]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, []);

  // Beklenmedik bir durumda "GOOOL" yazısı ekranda takılı kalmasın.
  useEffect(() => {
    if (!goalInfo) return;
    const timer = window.setTimeout(() => setGoalInfo(null), GOAL_FALLBACK_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [goalInfo]);

  useEffect(() => () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
  }, []);

  const ownIndex = Math.max(0, snapshot?.players.findIndex((player) => player.id === user?.id) ?? 0);
  ownIndexRef.current = ownIndex;

  // Çizim, ağ güncellemelerinden bağımsız 60 FPS döngüde yapılır ve iki anlık görüntü arasında interpolasyon uygular.
  useEffect(() => {
    let frame = 0;
    let spin = 0;
    let lastBallX: number | null = null;
    let lastExcitementAt = 0;
    const render = (time: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const state = sampleState(bufferRef.current, time - INTERPOLATION_DELAY_MS);
        if (state) {
          if (lastBallX !== null && Math.abs(state.ball.x - lastBallX) < 80) {
            spin += (state.ball.x - lastBallX) / BALL_RADIUS;
          }
          lastBallX = state.ball.x;
          // Top kaleye yaklaştıkça tribün coşar.
          if (time - lastExcitementAt > 220) {
            lastExcitementAt = time;
            const edge = Math.min(state.ball.x, FIELD_WIDTH - state.ball.x);
            audioRef.current.setExcitement(Math.max(0, 1 - edge / 300));
          }
        }
        fxRef.current = fxRef.current.filter((item) => time - item.born < FX_LIFETIME_MS);
        drawField(canvas, state, {
          ownIndex: ownIndexRef.current,
          ballSpin: spin,
          time,
          fx: fxRef.current,
          celebrating: state?.pendingReset ?? false,
        });
      }
      frame = window.requestAnimationFrame(render);
    };
    frame = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    const onKeyChange = (event: KeyboardEvent, pressed: boolean) => {
      if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (!["a", "d", "w", " ", "arrowleft", "arrowright", "arrowup"].includes(key)) return;
      event.preventDefault();
      if (key === "a" || key === "arrowleft") setKey("left", pressed);
      if (key === "d" || key === "arrowright") setKey("right", pressed);
      if (key === "w" || key === "arrowup") setKey("jump", pressed);
      if (key === " ") setKey("kick", pressed);
    };
    const onDown = (event: KeyboardEvent) => onKeyChange(event, true);
    const onUp = (event: KeyboardEvent) => onKeyChange(event, false);
    const clearInput = () => {
      inputRef.current = { ...EMPTY_INPUT };
      sendInput();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", clearInput);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clearInput);
      document.removeEventListener("visibilitychange", clearInput);
      clearInput();
    };
  }, [sendInput, setKey]);

  const touchHandlers = (key: keyof HeadBallInput) => ({
    onPointerDown: (event: React.PointerEvent) => {
      event.preventDefault();
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
      setKey(key, true);
    },
    onPointerUp: () => setKey(key, false),
    onPointerCancel: () => setKey(key, false),
    onLostPointerCapture: () => setKey(key, false),
    onContextMenu: (event: React.SyntheticEvent) => event.preventDefault(),
  });

  const serverClock = snapshot ? clockNow + snapshot.serverNow - snapshot.receivedAt : clockNow;
  const matchClock = snapshot ? Math.max(serverClock, snapshot.startsAt) : clockNow;
  const remainingSeconds = snapshot ? Math.ceil(Math.max(0, snapshot.endsAt - matchClock) / 1000) : 90;
  const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const seconds = String(remainingSeconds % 60).padStart(2, "0");
  const rivalIndex = ownIndex === 0 ? 1 : 0;
  const startsInSeconds = snapshot ? Math.ceil((snapshot.startsAt - serverClock) / 1000) : 0;
  const state = snapshot?.state;
  const isKickoffPause = (state?.resetIn ?? 0) > 0 && !state?.pendingReset;
  const matchLive = remainingSeconds > 0 && startsInSeconds <= 0;
  const scorerName = goalInfo
    ? goalInfo.scorer === ownIndex
      ? "Sen attın!"
      : `${snapshot?.players[goalInfo.scorer]?.username ?? "Rakip"} attı!`
    : "";
  const matchStarted = Boolean(snapshot) && startsInSeconds <= 0;
  const matchOver = matchStarted && (finished || remainingSeconds === 0);
  const lastTen = matchLive && remainingSeconds <= 10;
  const ownGoals = state?.goals[ownIndex] ?? 0;
  const rivalGoals = state?.goals[rivalIndex] ?? 0;
  const result: MatchResult = ownGoals > rivalGoals ? "win" : ownGoals < rivalGoals ? "lose" : "draw";
  const serveToward = state?.serve?.toward ?? null;
  const serveText = serveToward === null ? "Top yukarıdan geliyor…" : serveToward === ownIndex ? "Top sana geliyor! ⬇" : "Top rakibe gidiyor…";

  // Son 10 saniye: bir kez duyuru, son 5 saniyede her saniye bip.
  useEffect(() => {
    if (!lastTen || announcedSecondRef.current === remainingSeconds) return;
    const first = announcedSecondRef.current === null;
    announcedSecondRef.current = remainingSeconds;
    if (first) {
      audioRef.current.lastSeconds();
      setLastTenBanner(true);
      later(() => setLastTenBanner(false), 1900);
    } else if (remainingSeconds <= 5) {
      audioRef.current.countdownTick(remainingSeconds);
    }
  }, [lastTen, remainingSeconds, later]);

  // Maç sonu: düdük + sonuca göre ses ve kutlama (bir kez).
  useEffect(() => {
    if (!matchOver || endedRef.current) return;
    endedRef.current = true;
    setGoalInfo(null);
    // "Geç" düğmesi kart göründükten biraz sonra açılır: maç biterken basılmaya devam eden
    // tuşlar/dokunuşlar yanlışlıkla sonuç ekranını geçmesin.
    later(() => setCanExit(true), 1800);
    audioRef.current.matchEnd(result);
    shake(6);
    if (result === "win" && !prefersReducedMotion()) {
      const colors = ownIndex === 0 ? ["#fb654e", "#fde047", "#ffffff"] : ["#38bdf8", "#fde047", "#ffffff"];
      later(() => {
        confetti({ colors, particleCount: 160, spread: 120, startVelocity: 45, origin: { x: 0.5, y: 0.5 }, disableForReducedMotion: true, zIndex: 60 });
        confetti({ colors, particleCount: 80, angle: 60, spread: 70, origin: { x: 0, y: 0.75 }, disableForReducedMotion: true, zIndex: 60 });
        confetti({ colors, particleCount: 80, angle: 120, spread: 70, origin: { x: 1, y: 0.75 }, disableForReducedMotion: true, zIndex: 60 });
      }, 1500);
    }
  }, [matchOver, result, ownIndex, later, shake]);

  const activeChips = (index: number, mine: boolean) =>
    POWER_UP_TYPES.filter((type) => (state?.players[index]?.effects?.[type] ?? 0) > 0).map((type) => (
      <PowerChip key={type} type={type} remaining={state?.players[index].effects[type] ?? 0} mine={mine} />
    ));

  return (
    <section className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-[#102b27] text-white shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-300">Foody Arena</p>
          <p className="mt-0.5 truncate text-sm font-black">{snapshot?.players[ownIndex]?.username ?? user?.username} <span className="px-1 text-emerald-300">vs</span> {snapshot?.players[rivalIndex]?.username ?? "Rakip"}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={audio.toggle}
            aria-pressed={audio.enabled}
            aria-label={audio.enabled ? "Oyun seslerini kapat" : "Oyun seslerini aç"}
            className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 text-base transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            <span aria-hidden="true">{audio.enabled ? "🔊" : "🔇"}</span>
          </button>
          <p aria-label="Maç skoru" className="font-mono text-xl font-black tabular-nums">
            <span className="text-[#fb8066]">{state?.goals[ownIndex] ?? 0}</span>
            <span className="px-2 text-white/40">:</span>
            <span className="text-sky-300">{state?.goals[rivalIndex] ?? 0}</span>
          </p>
          <p aria-label="Kalan süre" className={`min-w-16 rounded-lg px-2.5 py-1.5 text-center font-mono text-lg font-black tabular-nums transition-colors ${lastTen ? "headball-clock-alert bg-rose-600 text-white" : "bg-white/10"}`}>{minutes}:{seconds}</p>
        </div>
      </div>
      <div ref={stageRef} className="overflow-hidden bg-[#173b36]">
        <div className="relative">
        <canvas ref={canvasRef} aria-label="İki karakterin oynadığı futbol sahası" className="block aspect-[15/8] w-full" />
        <p role="status" className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/35 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">
          <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${connection === "Canlı maç" ? "bg-emerald-400" : "bg-amber-300"}`} />{connection}
        </p>
        {audio.enabled && !audio.unlocked && (
          <p className="pointer-events-none absolute right-3 top-3 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 text-[10px] font-bold text-white/85 backdrop-blur-sm">
            🔊 Sesi açmak için tuşa bas / dokun
          </p>
        )}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 hidden items-end justify-between gap-2 sm:flex">
          <div className="flex flex-wrap gap-1.5">{activeChips(ownIndex, true)}</div>
          <div className="flex flex-wrap justify-end gap-1.5">{activeChips(rivalIndex, false)}</div>
        </div>
        {remainingSeconds > 0 && startsInSeconds > 0 && (
          <p className="absolute inset-0 grid place-items-center bg-black/30 text-5xl font-black tabular-nums">{startsInSeconds}</p>
        )}
        {matchLive && isKickoffPause && (
          <p className="headball-kickoff pointer-events-none absolute inset-x-0 top-1/3 text-center text-2xl font-black tracking-wide text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.55)]">
            {serveText}
          </p>
        )}
        {goalInfo && matchLive && !matchOver && (
          <div key={goalInfo.key} role="status" className="headball-goal-overlay pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
            <span className="sr-only">Gol! {scorerName}</span>
            <div aria-hidden="true" className="headball-goal-flash absolute inset-0" />
            <div aria-hidden="true" className="headball-goal-rays absolute left-1/2 top-1/2" />
            <div aria-hidden="true" className="relative text-center">
              <p className="headball-goal-title flex justify-center">
                {"GOOOOL!".split("").map((letter, index) => (
                  <span key={index} className="headball-goal-letter" style={{ "--i": index } as React.CSSProperties}>{letter}</span>
                ))}
              </p>
              <p className="headball-goal-scorer mt-1 text-lg font-black text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.6)] sm:text-2xl">
                {scorerName}
              </p>
              <p className="headball-goal-score mt-2 inline-block rounded-full bg-black/45 px-4 py-1 font-mono text-xl font-black tabular-nums backdrop-blur-sm">
                <span className="text-[#fb8066]">{state?.goals[0] ?? 0}</span>
                <span className="px-2 text-white/50">:</span>
                <span className="text-sky-300">{state?.goals[1] ?? 0}</span>
              </p>
            </div>
          </div>
        )}
        {lastTenBanner && !goalInfo && (
          <p role="status" className="headball-last-ten pointer-events-none absolute inset-x-0 top-[18%] text-center">
            <span className="inline-block rounded-2xl bg-rose-600/90 px-5 py-2 text-2xl font-black italic tracking-wide text-white shadow-2xl shadow-rose-900/50 sm:text-4xl">
              ⏱ SON 10 SANİYE!
            </span>
          </p>
        )}
        {lastTen && !lastTenBanner && !goalInfo && (
          <p aria-hidden="true" key={remainingSeconds} className="headball-tick pointer-events-none absolute right-4 top-12 font-mono text-5xl font-black text-rose-300/90 drop-shadow-[0_3px_10px_rgba(0,0,0,0.6)]">
            {remainingSeconds}
          </p>
        )}
        {!snapshot && remainingSeconds === 0 && <p className="absolute inset-0 grid place-items-center bg-black/35 text-2xl font-black">Süre doldu</p>}
        {matchOver && (
          <div role="status" className={`headball-final pointer-events-none absolute inset-0 grid place-items-center overflow-hidden px-4 headball-final-${result}`}>
            <div aria-hidden="true" className="headball-final-rays absolute left-1/2 top-1/2" />
            <div className="headball-final-card relative w-full max-w-md rounded-2xl border border-white/15 bg-[#0b201d]/90 px-4 py-2.5 text-center shadow-2xl backdrop-blur-md sm:rounded-3xl sm:p-7">
              <p className="text-[9px] font-black uppercase tracking-[0.3em] text-emerald-300 sm:text-[10px]">Maç bitti</p>
              <p className="headball-final-title mt-0.5 text-2xl font-black italic tracking-tight sm:mt-1 sm:text-5xl">
                {result === "win" ? "KAZANDIN! 🏆" : result === "lose" ? "KAYBETTİN" : "BERABERE 🤝"}
              </p>
              <div className="mt-1 flex items-center justify-center gap-4 sm:mt-4">
                <div className="min-w-0 flex-1 text-right">
                  <p className="truncate text-xs font-bold text-white/70">{snapshot?.players[ownIndex]?.username ?? "Sen"}</p>
                  <p className="font-mono text-3xl font-black tabular-nums text-[#fb8066] sm:text-5xl">{ownGoals}</p>
                </div>
                <span className="text-2xl font-black text-white/40">:</span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-xs font-bold text-white/70">{snapshot?.players[rivalIndex]?.username ?? "Rakip"}</p>
                  <p className="font-mono text-3xl font-black tabular-nums text-sky-300 sm:text-5xl">{rivalGoals}</p>
                </div>
              </div>
              <dl className="mt-4 hidden grid-cols-2 gap-2 text-xs font-bold sm:grid">
                <div className="rounded-xl bg-white/5 px-3 py-2">
                  <dt className="text-white/55">Şut</dt>
                  <dd className="mt-0.5 font-mono text-base tabular-nums">{statsRef.current.shots[ownIndex]} – {statsRef.current.shots[rivalIndex]}</dd>
                </div>
                <div className="rounded-xl bg-white/5 px-3 py-2">
                  <dt className="text-white/55">Toplanan balon</dt>
                  <dd className="mt-0.5 font-mono text-base tabular-nums">{statsRef.current.powerUps[ownIndex]} – {statsRef.current.powerUps[rivalIndex]}</dd>
                </div>
              </dl>
              <button
                type="button"
                disabled={!canExit || exitRequested}
                data-key-guard-allow-enter
                onClick={() => {
                  setExitRequested(true);
                  challenge?.onExit?.();
                }}
                className="headball-final-exit pointer-events-auto mt-2 inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-1.5 text-xs font-black text-emerald-950 shadow-lg shadow-emerald-900/40 transition hover:bg-emerald-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200/60 disabled:cursor-not-allowed disabled:opacity-40 sm:mt-4 sm:px-5 sm:py-2.5 sm:text-sm"
              >
                {exitRequested ? "Sonuç hazırlanıyor…" : canExit ? "Geç ›" : "Bekle…"}
              </button>
            </div>
          </div>
        )}
        </div>
        {/* Dar ekranda göstergeler sahayı kapatmasın diye sahanın altında ayrı bir şeritte durur. */}
        <div className="flex min-h-10 flex-wrap items-center justify-between gap-1.5 px-3 py-2 sm:hidden">
          <div className="flex flex-wrap gap-1.5">{activeChips(ownIndex, true)}</div>
          <div className="flex flex-wrap justify-end gap-1.5">{activeChips(rivalIndex, false)}</div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-4 pt-3 md:hidden">
        <div className="flex gap-2">
          <button type="button" aria-label="Sola git" className={TOUCH_BUTTON} {...touchHandlers("left")}>◀</button>
          <button type="button" aria-label="Sağa git" className={TOUCH_BUTTON} {...touchHandlers("right")}>▶</button>
        </div>
        <div className="flex gap-2">
          <button type="button" aria-label="Zıpla" className={TOUCH_BUTTON} {...touchHandlers("jump")}>⤒</button>
          <button type="button" aria-label="Vur" className={`${TOUCH_BUTTON} bg-emerald-400/25`} {...touchHandlers("kick")}>VUR</button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[11px] font-semibold text-white/75 sm:px-5">
        <span><kbd className="rounded bg-white/15 px-1.5 py-1 text-white">A</kbd> <kbd className="rounded bg-white/15 px-1.5 py-1 text-white">D</kbd> hareket</span>
        <span><kbd className="rounded bg-white/15 px-1.5 py-1 text-white">W</kbd> zıpla</span>
        <span><kbd className="rounded bg-white/15 px-1.5 py-1 text-white">Space</kbd> vur</span>
        <span className="text-white/55">Vururken rakip kaleye doğru bas: sert şut · geri bas: aşırtma · havada: vole</span>
        <span className="w-full text-white/55">Balonlar: {POWER_UP_TYPES.map((type) => `${POWER_UP_STYLE[type].icon} ${POWER_UP_STYLE[type].label}`).join(" · ")}</span>
      </div>
    </section>
  );
};

export default HeadBallGame;
