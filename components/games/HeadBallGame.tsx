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

const EMPTY_INPUT: HeadBallInput = { left: false, right: false, jump: false, kick: false };
const FX_LIFETIME_MS = 1500;
const GOAL_FALLBACK_HIDE_MS = 4500;

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

const TOUCH_BUTTON =
  "grid h-14 min-w-14 touch-none select-none place-items-center rounded-2xl border border-white/15 bg-white/10 px-4 text-lg font-black text-white active:bg-white/25";

function PowerChip({ type, remaining, mine }: { type: PowerUpType; remaining: number; mine: boolean }) {
  const style = POWER_UP_STYLE[type];
  const label = type === "freeze" ? (mine ? "Donduruldun" : "Rakip dondu") : style.label;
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
  const challengeId = challenge?.challengeId;
  const audio = useHeadBallAudio();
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
        fx.push({ kind: "ring", x: event.x, y: event.y, born, color: rocket ? "#ff8a3d" : "#ffffff", size: rocket ? 95 : 56 });
        if (rocket) shake(5);
        break;
      }
      case "touch":
        fx.push({ kind: "ring", x: event.x, y: event.y, born, color: "rgba(255,255,255,0.75)", size: 30 });
        break;
      case "post":
        fx.push({ kind: "text", x: event.x, y: event.y - 14, born, color: "#fde68a", size: 20, text: "DİREK!" });
        shake(3);
        break;
      case "powerup": {
        if (!event.power) break;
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
    bufferRef.current = [];
    lastEventSeqRef.current = null;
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
        if (!result.ok) setConnection(result.error ?? "Odaya katılınamadı");
        else sendInput(); // yeniden bağlanınca basılı tuşları sunucuyla eşitle
      });
    });
    socket.on("headball:state", (next: Omit<HeadballSnapshot, "receivedAt">) => {
      if (next.challengeId !== challengeId) return;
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
      audioRef.current.finalWhistle();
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
          <p aria-label="Kalan süre" className="min-w-16 rounded-lg bg-white/10 px-2.5 py-1.5 text-center font-mono text-lg font-black tabular-nums">{minutes}:{seconds}</p>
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
            Top ortadan başlıyor…
          </p>
        )}
        {goalInfo && matchLive && (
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
        {remainingSeconds === 0 && <p className="absolute inset-0 grid place-items-center bg-black/35 text-2xl font-black">Süre doldu</p>}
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
        <span className="text-white/55">Sahadaki balonları topla: 🚀 ⚡ 🦘 ❄️</span>
      </div>
    </section>
  );
};

export default HeadBallGame;
