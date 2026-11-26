import React, { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "../../constants";
import { useAuth } from "../../context/AuthContext";
import type { MiniGameProps } from "./gameTypes";
import {
  BALL_RADIUS,
  FIELD_HEIGHT,
  FIELD_WIDTH,
  FLOOR_Y,
  GOAL_DEPTH,
  GOAL_TOP,
  GROUND_Y,
  KICK_DURATION,
  PLAYER_RADIUS,
  type HeadBallInput,
  type HeadBallPlayerState,
  type HeadBallState,
} from "../../src/realtime/headballRules";

interface HeadballSnapshot {
  challengeId: number;
  state: HeadBallState;
  startsAt: number;
  endsAt: number;
  serverNow: number;
  receivedAt: number;
  players: [{ id: number; username: string }, { id: number; username: string }];
}

const EMPTY_INPUT: HeadBallInput = { left: false, right: false, jump: false, kick: false };
// Sunucu ~30 Hz yayın yapar; çizimi bu kadar geriden izlemek iki anlık görüntü arasında akıcı interpolasyon sağlar.
const INTERPOLATION_DELAY_MS = 90;
const MAX_EXTRAPOLATION_MS = 70;
const MAX_BUFFERED_SNAPSHOTS = 12;

interface TimedState {
  at: number;
  state: HeadBallState;
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

function interpolatePlayer(a: HeadBallPlayerState, b: HeadBallPlayerState, t: number): HeadBallPlayerState {
  return {
    ...b,
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    vx: lerp(a.vx, b.vx, t),
    vy: lerp(a.vy, b.vy, t),
    kickTimer: b.kickTimer,
  };
}

function extrapolate(state: HeadBallState, seconds: number): HeadBallState {
  if (state.resetIn > 0 || seconds <= 0) return state;
  const ball = {
    ...state.ball,
    x: Math.min(FIELD_WIDTH - BALL_RADIUS, Math.max(BALL_RADIUS, state.ball.x + state.ball.vx * seconds)),
    y: Math.min(FLOOR_Y - BALL_RADIUS, Math.max(BALL_RADIUS, state.ball.y + state.ball.vy * seconds)),
  };
  const move = (player: HeadBallPlayerState): HeadBallPlayerState => ({
    ...player,
    x: Math.min(FIELD_WIDTH - PLAYER_RADIUS, Math.max(PLAYER_RADIUS, player.x + player.vx * seconds)),
    y: Math.min(GROUND_Y, player.y + player.vy * seconds),
  });
  return { ...state, ball, players: [move(state.players[0]), move(state.players[1])] };
}

function sampleState(buffer: TimedState[], renderAt: number): HeadBallState | null {
  if (buffer.length === 0) return null;
  const last = buffer[buffer.length - 1];
  if (renderAt >= last.at) return extrapolate(last.state, Math.min(renderAt - last.at, MAX_EXTRAPOLATION_MS) / 1000);
  if (renderAt <= buffer[0].at) return buffer[0].state;
  for (let index = buffer.length - 2; index >= 0; index -= 1) {
    const from = buffer[index];
    if (from.at > renderAt) continue;
    const to = buffer[index + 1];
    const t = (renderAt - from.at) / Math.max(1, to.at - from.at);
    const discontinuity =
      from.state.goals[0] !== to.state.goals[0] ||
      from.state.goals[1] !== to.state.goals[1] ||
      (from.state.resetIn > 0) !== (to.state.resetIn > 0);
    if (discontinuity) return t < 0.5 ? from.state : to.state;
    return {
      ...to.state,
      players: [
        interpolatePlayer(from.state.players[0], to.state.players[0], t),
        interpolatePlayer(from.state.players[1], to.state.players[1], t),
      ],
      ball: {
        x: lerp(from.state.ball.x, to.state.ball.x, t),
        y: lerp(from.state.ball.y, to.state.ball.y, t),
        vx: lerp(from.state.ball.vx, to.state.ball.vx, t),
        vy: lerp(from.state.ball.vy, to.state.ball.vy, t),
      },
    };
  }
  return last.state;
}

function drawGoal(ctx: CanvasRenderingContext2D, side: 1 | -1) {
  const x = side === 1 ? 0 : FIELD_WIDTH;
  ctx.fillStyle = "rgba(255,255,255,0.11)";
  ctx.fillRect(side === 1 ? x : x - GOAL_DEPTH, GOAL_TOP, GOAL_DEPTH, FLOOR_Y - GOAL_TOP);
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1;
  for (let offset = 12; offset < GOAL_DEPTH; offset += 12) {
    ctx.beginPath();
    ctx.moveTo(x + offset * side, GOAL_TOP + 3);
    ctx.lineTo(x + offset * side, FLOOR_Y - 2);
    ctx.stroke();
  }
  for (let row = GOAL_TOP + 14; row < FLOOR_Y; row += 14) {
    ctx.beginPath();
    ctx.moveTo(x, row);
    ctx.lineTo(x + GOAL_DEPTH * side, row);
    ctx.stroke();
  }
  // Üst direk fiziği ile aynı: 4 px yarıçaplı çubuk.
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, GOAL_TOP);
  ctx.lineTo(x + GOAL_DEPTH * side, GOAL_TOP);
  ctx.stroke();
  ctx.lineCap = "butt";
}

function kickAngle(timer: number): number {
  if (timer <= 0) return 0.9;
  const progress = 1 - timer / KICK_DURATION;
  if (progress < 0.2) return lerp(0.9, 1.45, progress / 0.2);
  if (progress < 0.5) return 1.45;
  return lerp(1.45, 0.9, (progress - 0.5) / 0.5);
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: HeadBallPlayerState,
  direction: 1 | -1,
  color: string,
  label: string,
  isOwn: boolean,
  time: number,
) {
  const height = Math.max(0, GROUND_Y - player.y);
  const shadowScale = 1 - Math.min(height / 160, 0.55);
  ctx.save();
  ctx.fillStyle = "rgba(7,25,22,0.28)";
  ctx.beginPath();
  ctx.ellipse(player.x, FLOOR_Y - 2, 28 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(player.x, player.y);
  ctx.scale(direction, 1);

  // Bacak kafanın arkasında kalır; ayakkabı kafanın önünde sallanır.
  const angle = kickAngle(player.kickTimer);
  const pivotX = 2;
  const pivotY = 8;
  const reach = 28;
  const footX = pivotX + Math.sin(angle) * reach;
  const footY = pivotY + Math.cos(angle) * reach;
  ctx.strokeStyle = "#17221f";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(footX, footY);
  ctx.stroke();
  ctx.lineCap = "butt";

  // Kafa (çarpışma dairesiyle aynı yarıçap).
  ctx.fillStyle = "#f0c49b";
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17221f";
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_RADIUS, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineTo(0, -6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_RADIUS - 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(12, -2, 7.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17221f";
  ctx.beginPath();
  ctx.arc(14.5, -1, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#7a3b2a";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(7, 12, 8, 0.15 * Math.PI, 0.7 * Math.PI);
  ctx.stroke();

  // Ayakkabı kafanın önünde çizilir.
  ctx.save();
  ctx.translate(footX, footY);
  ctx.rotate(Math.PI / 2 - angle);
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-4, -6, 20, 12, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = "#fff";
  ctx.font = "900 13px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, 0, -PLAYER_RADIUS - 8);
  if (isOwn) {
    const bob = Math.sin(time / 180) * 2;
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(0, -PLAYER_RADIUS - 16 + bob);
    ctx.lineTo(-6, -PLAYER_RADIUS - 26 + bob);
    ctx.lineTo(6, -PLAYER_RADIUS - 26 + bob);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, spin: number) {
  const height = Math.max(0, FLOOR_Y - BALL_RADIUS - y);
  const shadowScale = 1 - Math.min(height / 380, 0.6);
  ctx.save();
  ctx.fillStyle = "rgba(7,25,22,0.26)";
  ctx.beginPath();
  ctx.ellipse(x, FLOOR_Y - 2, 14 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = "#fffdf4";
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#18302b";
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const angle of [0, 1.25, 2.5, 3.75, 5]) {
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 9, Math.sin(angle) * 9, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(24,48,43,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawField(
  canvas: HTMLCanvasElement,
  state: HeadBallState | null,
  ownIndex: number,
  ballSpin: number,
  time: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== FIELD_WIDTH * ratio || canvas.height !== FIELD_HEIGHT * ratio) {
    canvas.width = FIELD_WIDTH * ratio;
    canvas.height = FIELD_HEIGHT * ratio;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const turf = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  turf.addColorStop(0, "#187b59");
  turf.addColorStop(1, "#0f6048");
  ctx.fillStyle = "#173b36";
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  ctx.fillStyle = turf;
  ctx.fillRect(0, 120, FIELD_WIDTH, FLOOR_Y - 120);
  for (let stripe = 0; stripe < 9; stripe += 1) {
    ctx.fillStyle = stripe % 2 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.025)";
    ctx.fillRect(stripe * 100, 120, 100, FLOOR_Y - 120);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(FIELD_WIDTH / 2, 120);
  ctx.lineTo(FIELD_WIDTH / 2, FLOOR_Y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(FIELD_WIDTH / 2, FLOOR_Y - 2, 55, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#d6f3d6";
  ctx.fillRect(0, FLOOR_Y, FIELD_WIDTH, FIELD_HEIGHT - FLOOR_Y);
  ctx.fillStyle = "#f7faf4";
  ctx.fillRect(0, FLOOR_Y - 4, FIELD_WIDTH, 4);
  drawGoal(ctx, 1);
  drawGoal(ctx, -1);

  const players = state?.players;
  const ball = state?.ball ?? { x: FIELD_WIDTH / 2, y: FLOOR_Y - BALL_RADIUS };
  const fallback = (x: number): HeadBallPlayerState => ({
    x, y: GROUND_Y, vx: 0, vy: 0, grounded: true, jumpWasPressed: false, jumpBuffer: 0,
    kickCooldown: 0, kickTimer: 0, kickHit: false,
  });
  const left = players?.[0] ?? fallback(110);
  const right = players?.[1] ?? fallback(FIELD_WIDTH - 110);
  drawPlayer(ctx, left, 1, "#fb654e", "1", ownIndex === 0, time);
  drawPlayer(ctx, right, -1, "#38bdf8", "2", ownIndex === 1, time);
  drawBall(ctx, ball.x, ball.y, ballSpin);
}

const TOUCH_BUTTON =
  "grid h-14 min-w-14 select-none place-items-center rounded-2xl border border-white/15 bg-white/10 px-4 text-lg font-black text-white active:bg-white/25 touch-none";

const HeadBallGame: React.FC<MiniGameProps> = ({ challenge }) => {
  const { user, token } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const inputRef = useRef<HeadBallInput>({ ...EMPTY_INPUT });
  const bufferRef = useRef<TimedState[]>([]);
  const ownIndexRef = useRef(0);
  const [snapshot, setSnapshot] = useState<HeadballSnapshot | null>(null);
  const [connection, setConnection] = useState("Bağlanıyor");
  const [clockNow, setClockNow] = useState(Date.now());
  const challengeId = challenge?.challengeId;

  const sendInput = useCallback(() => {
    socketRef.current?.emit("headball:input", { ...inputRef.current });
  }, []);

  // Yalnızca değişen tuşları gönderir: tuş tekrarı (key repeat) sunucuyu boşuna meşgul etmez.
  const setKey = useCallback((key: keyof HeadBallInput, pressed: boolean) => {
    if (inputRef.current[key] === pressed) return;
    inputRef.current = { ...inputRef.current, [key]: pressed };
    sendInput();
  }, [sendInput]);

  useEffect(() => {
    if (!token || !challengeId) return;
    setConnection("Bağlanıyor");
    setSnapshot(null);
    bufferRef.current = [];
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
      setSnapshot({ ...next, receivedAt: Date.now() });
      setConnection("Canlı maç");
    });
    socket.on("headball:finished", () => setConnection("Maç sona erdi"));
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

  const ownIndex = Math.max(0, snapshot?.players.findIndex((player) => player.id === user?.id) ?? 0);
  ownIndexRef.current = ownIndex;

  // Çizim, ağ güncellemelerinden bağımsız 60 FPS döngüde yapılır ve iki anlık görüntü arasında interpolasyon uygular.
  useEffect(() => {
    let frame = 0;
    let spin = 0;
    let lastBallX: number | null = null;
    const render = (time: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const state = sampleState(bufferRef.current, time - INTERPOLATION_DELAY_MS);
        if (state) {
          if (lastBallX !== null && Math.abs(state.ball.x - lastBallX) < 80) {
            spin += (state.ball.x - lastBallX) / BALL_RADIUS;
          }
          lastBallX = state.ball.x;
        }
        drawField(canvas, state, ownIndexRef.current, spin, time);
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
  const isGoalPause = (snapshot?.state.resetIn ?? 0) > 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-[#102b27] text-white shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-300">Foody Arena</p>
          <p className="mt-0.5 truncate text-sm font-black">{snapshot?.players[ownIndex]?.username ?? user?.username} <span className="px-1 text-emerald-300">vs</span> {snapshot?.players[rivalIndex]?.username ?? "Rakip"}</p>
        </div>
        <div className="flex items-center gap-3">
          <p aria-label="Maç skoru" className="font-mono text-xl font-black tabular-nums">
            <span className="text-[#fb8066]">{snapshot?.state.goals[ownIndex] ?? 0}</span>
            <span className="px-2 text-white/40">:</span>
            <span className="text-sky-300">{snapshot?.state.goals[rivalIndex] ?? 0}</span>
          </p>
          <p aria-label="Kalan süre" className="min-w-16 rounded-lg bg-white/10 px-2.5 py-1.5 text-center font-mono text-lg font-black tabular-nums">{minutes}:{seconds}</p>
        </div>
      </div>
      <div className="relative bg-[#173b36]">
        <canvas ref={canvasRef} aria-label="İki karakterin oynadığı futbol sahası" className="block aspect-[15/8] w-full" />
        <p role="status" className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/35 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">
          <span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${connection === "Canlı maç" ? "bg-emerald-400" : "bg-amber-300"}`} />{connection}
        </p>
        {remainingSeconds > 0 && startsInSeconds > 0 && (
          <p className="absolute inset-0 grid place-items-center bg-black/30 text-5xl font-black tabular-nums">{startsInSeconds}</p>
        )}
        {remainingSeconds > 0 && startsInSeconds <= 0 && isGoalPause && (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-6xl font-black italic tracking-wide text-yellow-300 drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]">GOL!</p>
        )}
        {remainingSeconds === 0 && <p className="absolute inset-0 grid place-items-center bg-black/35 text-2xl font-black">Süre doldu</p>}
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
      </div>
    </section>
  );
};

export default HeadBallGame;
