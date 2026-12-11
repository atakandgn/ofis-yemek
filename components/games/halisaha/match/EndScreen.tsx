/**
 * Maç sonu ekranı: kazanan takım kutlaması, skor, takım istatistikleri (şut, topla oynama),
 * oyuncu tablosu, maçın oyuncusu ve "Lobiye Dön".
 */
import React, { useEffect, useRef } from "react";
import confetti from "canvas-confetti";
import gsap from "gsap";
import { ArrowLeft, Star, Trophy } from "lucide-react";
import type { MatchResult } from "../../../../src/realtime/halisaha/protocol";
import { getHaliSahaAudio } from "../audio/HaliSahaAudio";
import { HsButton, TEAM_META } from "../ui";

const REASON: Record<MatchResult["reason"], string> = {
  time: "Süre doldu",
  goalLimit: "Gol limitine ulaşıldı",
  goldenGoal: "Altın gol!",
  forfeit: "Rakip takım sahadan ayrıldı",
  overtimeLimit: "Uzatma da berabere bitti",
};

const EndScreen: React.FC<{ result: MatchResult; selfId: number; onBack: () => void }> = ({ result, selfId, onBack }) => {
  const ref = useRef<HTMLDivElement>(null);
  const me = result.players.find((player) => player.id === selfId);
  const won = Boolean(me && result.winner === me.team);
  const lost = Boolean(me && result.winner && result.winner !== me.team);
  const winnerMeta = result.winner ? TEAM_META[result.winner] : null;
  const mvp = result.players.find((player) => player.id === result.mvpId) ?? null;

  useEffect(() => {
    const audio = getHaliSahaAudio();
    audio.play("fanfare", { volume: lost ? 0.45 : 1 });
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && result.winner) {
      const colors = result.winner === "red" ? ["#e5484d", "#ff8a80", "#ffffff", "#ffd43b"] : ["#3b82f6", "#93c5fd", "#ffffff", "#ffd43b"];
      const fire = (angle: number, x: number) => confetti({ particleCount: 90, angle, spread: 70, origin: { x, y: 0.75 }, colors, zIndex: 1700, disableForReducedMotion: true });
      fire(60, 0);
      fire(120, 1);
      const timer = window.setTimeout(() => confetti({ particleCount: 140, spread: 120, startVelocity: 42, origin: { x: 0.5, y: 0.35 }, colors, zIndex: 1700 }), 450);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [result.matchId, result.winner, lost]);

  useEffect(() => {
    const context = gsap.context(() => {
      gsap.from(".hs-end-panel", { scale: 0.85, opacity: 0, duration: 0.55, ease: "back.out(1.6)" });
      gsap.from(".hs-end-trophy", { y: -60, rotate: -30, opacity: 0, duration: 0.9, ease: "bounce.out", delay: 0.2 });
      gsap.from(".hs-end-row", { x: -20, opacity: 0, duration: 0.35, stagger: 0.06, delay: 0.45, ease: "power2.out" });
      gsap.from(".hs-end-bar", { scaleX: 0, transformOrigin: "left", duration: 0.9, delay: 0.5, ease: "power3.out" });
    }, ref);
    return () => context.revert();
  }, [result.matchId]);

  const title = result.winner === null ? "Berabere!" : `${winnerMeta!.label} kazandı!`;
  const subtitle = me ? (won ? "Tebrikler, kazandın! 🎉" : lost ? "Bu sefer olmadı — rövanş?" : "Dostluk kazandı.") : "Maç tamamlandı";
  const showPowers = result.players.some((player) => (player.powerUps ?? 0) > 0);
  const sorted = [...result.players].sort((a, b) => (a.team === b.team ? b.goals - a.goals : a.team === "red" ? -1 : 1));

  return (
    <div ref={ref} className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <div
        className="hs-end-panel hs-panel relative w-full max-w-2xl overflow-hidden rounded-3xl p-6 sm:p-8"
        style={{ boxShadow: winnerMeta ? `0 0 0 1px ${winnerMeta.glow}, 0 30px 90px ${winnerMeta.glow}` : undefined }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-40 opacity-60"
          style={{ background: `radial-gradient(ellipse at top, ${winnerMeta?.color ?? "#94a3b8"}66, transparent 70%)` }}
        />
        <div className="relative flex flex-col items-center text-center">
          <Trophy className="hs-end-trophy h-14 w-14 text-[color:var(--hs-gold)] drop-shadow-[0_0_18px_rgba(255,212,59,0.65)]" />
          <h2 className="hs-display mt-2 text-4xl sm:text-5xl" style={{ color: winnerMeta?.color ?? "#ffffff" }}>{title}</h2>
          <p className="mt-1 text-sm font-bold text-white/70">{subtitle} · {REASON[result.reason]}</p>
          <div className="mt-4 flex items-center gap-4 text-5xl font-black italic">
            <span style={{ color: TEAM_META.red.color }}>{result.score[0]}</span>
            <span className="text-white/30">–</span>
            <span style={{ color: TEAM_META.blue.color }}>{result.score[1]}</span>
          </div>
        </div>

        <div className="relative mt-6 space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-black uppercase tracking-wider text-white/60">
              <span>%{result.possession.red}</span>
              <span>Topla oynama</span>
              <span>%{result.possession.blue}</span>
            </div>
            <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
              <div className="hs-end-bar h-full" style={{ width: `${result.possession.red}%`, background: TEAM_META.red.color }} />
              <div className="h-full flex-1" style={{ background: TEAM_META.blue.color }} />
            </div>
          </div>
          <div className="flex justify-between text-sm font-bold">
            <span style={{ color: TEAM_META.red.color }}>{result.shots.red} şut</span>
            <span className="text-white/50">Şutlar</span>
            <span style={{ color: TEAM_META.blue.color }}>{result.shots.blue} şut</span>
          </div>
        </div>

        {mvp && (
          <div className="hs-end-row relative mt-5 flex items-center gap-3 rounded-2xl border border-[color:var(--hs-gold)]/40 bg-[color:var(--hs-gold)]/10 px-4 py-3">
            <Star className="h-7 w-7 shrink-0 fill-[color:var(--hs-gold)] text-[color:var(--hs-gold)]" />
            <div className="min-w-0 text-left">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[color:var(--hs-gold)]">Maçın oyuncusu</p>
              <p className="truncate text-lg font-black">{mvp.name}</p>
            </div>
            <p className="ml-auto text-right text-xs font-bold text-white/70">
              {mvp.goals} gol · {mvp.assists} asist · {mvp.shots} şut
            </p>
          </div>
        )}

        <table className="relative mt-5 w-full text-sm">
          <thead>
            <tr className="text-[10px] font-black uppercase tracking-wider text-white/45">
              <th className="pb-2 text-left">Oyuncu</th>
              <th className="pb-2">Gol</th>
              <th className="pb-2">Asist</th>
              <th className="pb-2">Şut</th>
              <th className="pb-2">Dokunuş</th>
              {showPowers && <th className="hs-emoji pb-2 text-sm" title="Toplanan güç balonu">⚡</th>}
            </tr>
          </thead>
          <tbody>
            {sorted.map((player) => (
              <tr key={player.id} className={`hs-end-row border-t border-white/5 ${player.id === selfId ? "bg-white/[0.04]" : ""}`}>
                <td className="py-2 text-left font-bold">
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: TEAM_META[player.team].color }} />
                  {player.name}
                  {player.id === result.mvpId && <Star className="ml-1 inline h-3.5 w-3.5 fill-[color:var(--hs-gold)] text-[color:var(--hs-gold)]" />}
                  {player.ownGoals > 0 && <span className="ml-1 text-[10px] text-red-300">({player.ownGoals} k.k.)</span>}
                </td>
                <td className="py-2 text-center font-black tabular-nums">{player.goals}</td>
                <td className="py-2 text-center tabular-nums">{player.assists}</td>
                <td className="py-2 text-center tabular-nums">{player.shots}</td>
                <td className="py-2 text-center tabular-nums text-white/70">{player.touches}</td>
                {showPowers && <td className="py-2 text-center tabular-nums text-amber-200">{player.powerUps ?? 0}</td>}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="relative mt-6 flex justify-center">
          <HsButton variant="primary" onClick={onBack} className="h-13 min-w-[220px] px-8 py-3.5 text-base" autoFocus>
            <ArrowLeft className="h-5 w-5" /> Lobiye Dön
          </HsButton>
        </div>
      </div>
    </div>
  );
};

export default EndScreen;
