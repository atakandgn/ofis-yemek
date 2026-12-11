/**
 * Maç içi üst arayüz parçaları: skor tablosu, gol yazısı, geri sayım ve bilgi şeritleri.
 * Hepsi DOM + GSAP; Phaser yalnızca sahayı çizer.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { POWERS, TICK_RATE, type PowerId } from "../../../../src/realtime/halisaha/config";
import { EMOTES, EMOTE_KEYS, POWER_INFO } from "../../../../src/realtime/halisaha/cosmetics";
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
  // 3 ve daha kalabalık takımlarda isimler küçük yazıyla yan yana akar (skor tablosu uzamasın)
  const names = (team: Team) => {
    const entries = roster.filter((entry) => entry.team === team);
    const crowded = entries.length > 2;
    return entries.map((entry, index) => (
      <span
        key={entry.id}
        className={`${crowded ? "inline text-[10px]" : "block truncate"} ${entry.id === selfId ? "text-[#ffe066]" : ""} ${connected.get(entry.id) === false ? "line-through opacity-50" : ""}`}
      >
        {entry.name}
        {crowded && index < entries.length - 1 ? ", " : ""}
      </span>
    ));
  };
  const [red, blue] = snapshot?.sc ?? [0, 0];
  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-stretch overflow-hidden rounded-2xl border border-white/10 bg-black/60 shadow-[0_14px_40px_rgba(0,0,0,0.5)] backdrop-blur-md">
      <div className="flex w-[min(20vw,180px)] items-center justify-end gap-2 px-3 py-1.5 text-right text-[12px] font-extrabold leading-tight" style={{ background: `linear-gradient(90deg, transparent, ${TEAM_META.red.soft})` }}>
        <div className="line-clamp-3 min-w-0">{names("red")}</div>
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
        <div className="line-clamp-3 min-w-0">{names("blue")}</div>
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

/** Kendi aktif gücümüz (Özel Güçler modu): güç adı, ne yaptığı ve kalan süre çubuğu. Donunca uyarı. */
export const PowerCard: React.FC<{ power: PowerId | null; powerLeft: number; frozen: boolean }> = ({ power, powerLeft, frozen }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || (!power && !frozen)) return;
    gsap.fromTo(ref.current, { y: -14, scale: 0.85, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2)" });
  }, [power, frozen]);
  if (!power && !frozen) return null;
  const def = POWER_INFO[power ?? "turbo"];
  const fraction = power ? Math.max(0, Math.min(1, powerLeft / POWERS[power].durationTicks)) : 0;
  return (
    <div ref={ref} className="pointer-events-none absolute left-1/2 top-[78px] z-20 flex -translate-x-1/2 flex-col items-center gap-1.5" aria-live="polite">
      {power && (
        <div className="flex items-center gap-2.5 rounded-2xl border px-3.5 py-2 backdrop-blur-md" style={{ background: "rgba(0,0,0,0.65)", borderColor: def.color, boxShadow: `0 0 24px ${def.color}66` }}>
          <span className="hs-emoji text-2xl leading-none">{def.emoji}</span>
          <div className="min-w-[120px]">
            <p className="text-xs font-black uppercase tracking-wider" style={{ color: def.color }}>{def.name}</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full transition-[width] duration-100 ease-linear" style={{ width: `${fraction * 100}%`, background: def.color }} />
            </div>
            <p className="mt-1 max-w-[230px] text-[10px] font-semibold leading-snug text-white/65">{def.description}</p>
          </div>
          <span className="text-sm font-black tabular-nums text-white/85">{Math.ceil(powerLeft / TICK_RATE)} sn</span>
        </div>
      )}
      {frozen && (
        <div className="rounded-xl border border-sky-300/60 bg-sky-500/25 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-sky-100 backdrop-blur-md">
          ❄️ Dondun! Şut atamazsın
        </div>
      )}
    </div>
  );
};

/**
 * Maç içi ifade çubuğu: 1…9, 0 tuşları ya da tıklama. Bekleme süresince düğmeler soluk ve
 * dolan bir çubuk gösterir (spam koruması sunucuda da var).
 */
export const EmoteBar: React.FC<{ cooldown: () => number; onEmote: (index: number) => void; flash: number | null }> = ({ cooldown, onEmote, flash }) => {
  const [wait, setWait] = useState(0);
  const [total, setTotal] = useState(1);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const left = cooldown();
      setWait((previous) => {
        if (left > previous + 50) setTotal(left);
        return left;
      });
    }, 80);
    return () => window.clearInterval(timer);
  }, [cooldown]);
  const ready = wait <= 0;
  return (
    <div className="hs-panel absolute bottom-3 right-3 z-20 rounded-2xl p-1.5" role="toolbar" aria-label="İfadeler (1–0 tuşları)">
      <div className="grid grid-cols-5 gap-1 min-[1100px]:grid-cols-10">
        {EMOTES.map((emote, index) => (
          <button
            key={index}
            type="button"
            title={`${emote.text} (${EMOTE_KEYS[index]})`}
            aria-label={`${emote.text} ifadesi, kısayol ${EMOTE_KEYS[index]}`}
            disabled={!ready}
            onClick={() => onEmote(index)}
            className={`relative grid h-9 w-9 place-items-center rounded-xl text-lg transition enabled:hover:-translate-y-0.5 enabled:hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40 ${flash === index ? "bg-white/25" : "bg-white/[0.06]"}`}
          >
            <span aria-hidden="true" className="hs-emoji">{emote.emoji}</span>
            <span className="absolute bottom-0 right-0.5 text-[9px] font-black text-white/60">{EMOTE_KEYS[index]}</span>
          </button>
        ))}
      </div>
      {!ready && (
        <div className="mx-1 mt-1 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          <div className="h-full rounded-full bg-[color:var(--hs-accent)]" style={{ width: `${(1 - wait / Math.max(1, total)) * 100}%` }} />
        </div>
      )}
    </div>
  );
};
