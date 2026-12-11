/**
 * Maç içi üst arayüz parçaları: skor tablosu, gol yazısı, geri sayım ve bilgi şeritleri.
 * Hepsi DOM + GSAP; Phaser yalnızca sahayı çizer.
 */
import React, { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { TICK_RATE } from "../../../../src/realtime/halisaha/config";
import type { LobbyMemberView, RosterEntry, Snapshot, Team } from "../../../../src/realtime/halisaha/protocol";
import { TEAM_META } from "../ui";

export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const ScoreNumber: React.FC<{ value: number; color: string }> = ({ value, color }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const element = ref.current;
    if (!element) return;
    gsap.fromTo(
      element,
      { scale: 2.1, rotate: -8, color: "#ffffff", textShadow: `0 0 30px ${color}` },
      { scale: 1, rotate: 0, color: "#ffffff", textShadow: "0 0 0px transparent", duration: 0.9, ease: "elastic.out(1, 0.4)" },
    );
  }, [value, color]);
  return (
    <span ref={ref} className="inline-block min-w-[1.4ch] text-center tabular-nums">
      {value}
    </span>
  );
};

export const Scoreboard: React.FC<{
  snapshot: Snapshot | null;
  roster: RosterEntry[];
  members: LobbyMemberView[];
  durationMin: number;
  selfId: number;
}> = ({ snapshot, roster, members, durationMin, selfId }) => {
  const remaining = snapshot ? durationMin * 60 - snapshot.cl / TICK_RATE : durationMin * 60;
  const overtime = snapshot?.ov ?? false;
  const danger = !overtime && remaining <= 10 && snapshot?.ph !== "ended";
  const connected = new Map(members.map((member) => [member.userId, member.connected]));
  const names = (team: Team) =>
    roster.filter((entry) => entry.team === team).map((entry) => (
      <span key={entry.id} className={`block truncate ${entry.id === selfId ? "text-[#ffe066]" : ""} ${connected.get(entry.id) === false ? "line-through opacity-50" : ""}`}>
        {entry.name}
      </span>
    ));
  const [red, blue] = snapshot?.sc ?? [0, 0];
  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-stretch overflow-hidden rounded-2xl border border-white/10 bg-black/60 shadow-[0_14px_40px_rgba(0,0,0,0.5)] backdrop-blur-md">
      <div className="flex w-[min(20vw,180px)] items-center justify-end gap-2 px-3 py-1.5 text-right text-[12px] font-extrabold leading-tight" style={{ background: `linear-gradient(90deg, transparent, ${TEAM_META.red.soft})` }}>
        <div className="min-w-0">{names("red")}</div>
        <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: TEAM_META.red.color, boxShadow: `0 0 12px ${TEAM_META.red.glow}` }} />
      </div>
      <div className="flex items-center gap-1 bg-black/40 px-3 text-4xl font-black italic">
        <ScoreNumber value={red} color={TEAM_META.red.color} />
        <span className="text-white/30">:</span>
        <ScoreNumber value={blue} color={TEAM_META.blue.color} />
      </div>
      <div className="flex min-w-[86px] flex-col items-center justify-center border-x border-white/10 bg-black/30 px-3">
        {overtime ? (
          <>
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[color:var(--hs-gold)]">Altın gol</span>
            <span className="text-xl font-black tabular-nums text-[color:var(--hs-gold)]">+{formatClock((snapshot?.ot ?? 0) / TICK_RATE)}</span>
          </>
        ) : (
          <span className={`inline-block text-2xl font-black tabular-nums ${danger ? "hs-clock-danger" : ""}`}>{formatClock(remaining)}</span>
        )}
      </div>
      <div className="flex w-[min(20vw,180px)] items-center gap-2 px-3 py-1.5 text-[12px] font-extrabold leading-tight" style={{ background: `linear-gradient(270deg, transparent, ${TEAM_META.blue.soft})` }}>
        <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: TEAM_META.blue.color, boxShadow: `0 0 12px ${TEAM_META.blue.glow}` }} />
        <div className="min-w-0">{names("blue")}</div>
      </div>
    </div>
  );
};

export interface GoalInfo {
  key: number;
  team: Team;
  scorer: string | null;
  assist: string | null;
  ownGoal: boolean;
}

/** Ortada zıplayarak büyüyen "GOL!" yazısı ve atan oyuncunun ismi. */
export const GoalOverlay: React.FC<{ goal: GoalInfo }> = ({ goal }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const context = gsap.context(() => {
      const timeline = gsap.timeline();
      timeline
        .fromTo(".hs-goal-letter", { scale: 0, yPercent: 60, rotate: () => gsap.utils.random(-25, 25) }, { scale: 1, yPercent: 0, rotate: 0, duration: 0.7, ease: "elastic.out(1, 0.45)", stagger: 0.06 })
        .to(".hs-goal-letter", { yPercent: -14, duration: 0.22, ease: "power2.out", yoyo: true, repeat: 3, stagger: 0.05 }, "-=0.2")
        .fromTo(".hs-goal-sub", { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "back.out(2)" }, 0.45)
        .to(element, { opacity: 0, scale: 1.08, duration: 0.45, ease: "power2.in" }, 2.5);
    }, element);
    return () => context.revert();
  }, [goal.key]);
  const color = TEAM_META[goal.team].color;
  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center" aria-live="assertive">
      <div className="hs-goal-text hs-display flex" style={{ color }}>
        {"GOL!".split("").map((letter, index) => (
          <span key={index} className="hs-goal-letter inline-block" style={{ color: index === 3 ? "#ffffff" : color }}>
            {letter}
          </span>
        ))}
      </div>
      <div className="hs-goal-sub mt-2 rounded-2xl border border-white/15 bg-black/55 px-5 py-2 text-center backdrop-blur-md">
        <p className="text-2xl font-black">
          {goal.ownGoal ? "Kendi kalesine! " : ""}
          {goal.scorer ?? TEAM_META[goal.team].label}
        </p>
        {goal.assist && <p className="text-sm font-bold text-white/70">Asist: {goal.assist}</p>}
      </div>
    </div>
  );
};

export const CountdownOverlay: React.FC<{ value: string; tick: number }> = ({ value, tick }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    gsap.fromTo(ref.current, { scale: 2.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2.2)" });
    gsap.to(ref.current, { opacity: 0, scale: 0.7, duration: 0.3, delay: 0.62 });
  }, [tick]);
  return (
    <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center">
      <div ref={ref} className="hs-display text-[clamp(4rem,14vw,10rem)] text-white drop-shadow-[0_8px_0_rgba(0,0,0,0.35)]" style={{ textShadow: "0 0 50px rgba(198,244,50,0.6)" }}>
        {value}
      </div>
    </div>
  );
};

export const Banner: React.FC<{ title: string; subtitle?: string; tone?: "gold" | "neutral"; tick: number }> = ({ title, subtitle, tone = "neutral", tick }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    gsap.fromTo(ref.current, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.45, ease: "power3.out" });
  }, [tick]);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[30%] z-30 flex justify-center">
      <div ref={ref} className="border-y border-white/15 bg-black/65 px-12 py-3 text-center backdrop-blur-md" style={{ boxShadow: tone === "gold" ? "0 0 40px rgba(255,212,59,0.35)" : undefined }}>
        <p className={`hs-display text-4xl ${tone === "gold" ? "text-[color:var(--hs-gold)]" : "text-white"}`}>{title}</p>
        {subtitle && <p className="mt-1 text-sm font-bold text-white/70">{subtitle}</p>}
      </div>
    </div>
  );
};
