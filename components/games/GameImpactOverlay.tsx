import React from "react";
import type { GameImpact } from "./useGameFeedback";

interface GameImpactOverlayProps {
  impact: GameImpact | null;
  damageLabel?: string;
}

const GameImpactOverlay: React.FC<GameImpactOverlayProps> = ({
  impact,
  damageLabel = "-5 Puan",
}) => {
  if (!impact) return null;

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center animate-game-impact ${
        impact.blocked
          ? "bg-cyan-400/15"
          : "bg-rose-600/25 [box-shadow:inset_0_0_80px_rgba(190,24,93,0.65)]"
      }`}
      aria-hidden="true"
    >
      <div
        className={`rounded-2xl border px-5 py-3 text-center shadow-2xl backdrop-blur-sm ${
          impact.blocked
            ? "border-cyan-300/50 bg-cyan-950/85 text-cyan-100"
            : "border-rose-300/50 bg-rose-950/90 text-rose-100"
        }`}
      >
        <span className="block text-4xl">{impact.blocked ? "🛡️" : "💥"}</span>
        <span className="mt-1 block text-sm font-black uppercase tracking-[0.18em]">
          {impact.blocked ? "Bloklandı!" : damageLabel}
        </span>
      </div>
    </div>
  );
};

export default GameImpactOverlay;
