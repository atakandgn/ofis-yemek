import React, { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "../../constants";
import { useAuth } from "../../context/AuthContext";
import type { MiniGameProps } from "./gameTypes";
import {
  BALL_RADIUS,
  FIELD_HEIGHT,
  FIELD_WIDTH,
  FLOOR_Y,
  GOAL_TOP,
  PLAYER_RADIUS,
  type HeadBallInput,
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

function drawGoal(ctx: CanvasRenderingContext2D, x: number, direction: number) {
  const goalWidth = 58;
  ctx.fillStyle = "rgba(255,255,255,0.13)";
  ctx.fillRect(x, GOAL_TOP, goalWidth * direction, FLOOR_Y - GOAL_TOP);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, GOAL_TOP);
  ctx.lineTo(x + goalWidth * direction, GOAL_TOP);
  ctx.lineTo(x + goalWidth * direction, FLOOR_Y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = 1;
  for (let offset = 14; offset < goalWidth; offset += 14) {
    ctx.beginPath();
    ctx.moveTo(x + offset * direction, GOAL_TOP + 4);
    ctx.lineTo(x + offset * direction, FLOOR_Y - 2);
    ctx.stroke();
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, number: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(7,25,22,0.24)";
  ctx.beginPath();
  ctx.ellipse(0, PLAYER_RADIUS + 2, 27, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-22, -32, 44, 34, 12);
  ctx.fill();
  ctx.fillStyle = "#f0c49b";
  ctx.beginPath();
  ctx.arc(0, -43, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17221f";
  ctx.beginPath();
  ctx.arc(0, -51, 18, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "900 15px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(number, 0, -9);
  ctx.fillStyle = "#17221f";
  ctx.beginPath();
  ctx.arc(6, -43, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.shadowColor = "rgba(8,24,18,0.35)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = "#fffdf4";
  ctx.beginPath();
  ctx.arc(x, y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#18302b";
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const angle of [0, 1.25, 2.5, 3.75, 5]) {
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * 9, y + Math.sin(angle) * 9, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawField(canvas: HTMLCanvasElement, state: HeadBallState | null) {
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
  drawGoal(ctx, 4, 1);
  drawGoal(ctx, FIELD_WIDTH - 4, -1);
  if (state) {
    drawPlayer(ctx, state.players[0].x, state.players[0].y, "#fb654e", "1");
    drawPlayer(ctx, state.players[1].x, state.players[1].y, "#38bdf8", "2");
    drawBall(ctx, state.ball.x, state.ball.y);
  } else {
    drawPlayer(ctx, 110, FLOOR_Y - PLAYER_RADIUS, "#fb654e", "1");
    drawPlayer(ctx, FIELD_WIDTH - 110, FLOOR_Y - PLAYER_RADIUS, "#38bdf8", "2");
    drawBall(ctx, FIELD_WIDTH / 2, FLOOR_Y - BALL_RADIUS);
  }
}

const HeadBallGame: React.FC<MiniGameProps> = ({ challenge }) => {
  const { user, token } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const inputRef = useRef<HeadBallInput>({ ...EMPTY_INPUT });
  const [snapshot, setSnapshot] = useState<HeadballSnapshot | null>(null);
  const [connection, setConnection] = useState("Bağlanıyor");
  const [clockNow, setClockNow] = useState(Date.now());
  const challengeId = challenge?.challengeId;

  useEffect(() => {
    if (!token || !challengeId) return;
    setConnection("Bağlanıyor");
    setSnapshot(null);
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
      });
    });
    socket.on("headball:state", (next: Omit<HeadballSnapshot, "receivedAt">) => {
      if (next.challengeId !== challengeId) return;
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
  }, [token, challengeId]);

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (canvasRef.current) drawField(canvasRef.current, snapshot?.state ?? null);
  }, [snapshot]);

  useEffect(() => {
    const sendInput = () => socketRef.current?.emit("headball:input", inputRef.current);
    const onKeyChange = (event: KeyboardEvent, pressed: boolean) => {
      const key = event.key.toLowerCase();
      if (!["a", "d", "w", " ", "arrowleft", "arrowright", "arrowup"].includes(key)) return;
      event.preventDefault();
      if (key === "a" || key === "arrowleft") inputRef.current.left = pressed;
      if (key === "d" || key === "arrowright") inputRef.current.right = pressed;
      if (key === "w" || key === "arrowup") inputRef.current.jump = pressed;
      if (key === " ") inputRef.current.kick = pressed;
      sendInput();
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
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clearInput);
      clearInput();
    };
  }, []);

  const serverClock = snapshot ? clockNow + snapshot.serverNow - snapshot.receivedAt : clockNow;
  const matchClock = snapshot ? Math.max(serverClock, snapshot.startsAt) : clockNow;
  const remainingSeconds = snapshot ? Math.ceil(Math.max(0, snapshot.endsAt - matchClock) / 1000) : 90;
  const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const seconds = String(remainingSeconds % 60).padStart(2, "0");
  const ownIndex = snapshot?.players.findIndex((player) => player.id === user?.id) ?? 0;
  const rivalIndex = ownIndex === 0 ? 1 : 0;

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
        {remainingSeconds === 0 && <p className="absolute inset-0 grid place-items-center bg-black/35 text-2xl font-black">Süre doldu</p>}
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