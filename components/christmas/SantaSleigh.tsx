import React, { useCallback, useEffect, useRef, useState } from "react";
import { shouldAnimateSnow } from "./snowfall";
import { nextFlightDelay, planFlight, type Flight } from "./sleighFlight";
import { CHRISTMAS_CONFETTI_COLORS } from "../../utils/themedConfetti";

/* ─── Çizimler (satır içi SVG, dekoratif) ─────────────────────────────────── */

/** Sağa bakan, dörtnala koşan geyik. `rudolph` kırmızı ve parlayan burun verir. */
const Reindeer: React.FC<{ rudolph?: boolean; className?: string; coatColor?: string }> = ({
  rudolph,
  className,
  coatColor = "#8b5a2b",
}) => (
  <svg
    viewBox="0 0 64 50"
    aria-hidden="true"
    className={className}
    style={{ "--deer-coat": coatColor } as React.CSSProperties}
  >
    {/* arka bacaklar */}
    <g className="xmas-leg xmas-leg-b" stroke="#6b4423" strokeWidth="3.2" strokeLinecap="round">
      <line x1="20" y1="30" x2="13" y2="42" />
      <line x1="24" y1="31" x2="20" y2="44" />
    </g>
    {/* gövde */}
    <ellipse cx="29" cy="26" rx="16" ry="8.5" fill="var(--deer-coat)" />
    <ellipse cx="31" cy="29" rx="10" ry="4.5" fill="#c08a55" />
    <circle cx="13.5" cy="22" r="3" fill="#fffdf7" />
    {/* boyun ve baş */}
    <path d="M38 23 L46 11 L52 13 L45 27 Z" fill="var(--deer-coat)" />
    <ellipse cx="52" cy="12" rx="7" ry="4.6" fill="var(--deer-coat)" />
    <ellipse cx="46.5" cy="8.5" rx="2.6" ry="1.4" fill="#6b4423" transform="rotate(-30 46.5 8.5)" />
    <circle cx="52.5" cy="10.5" r="1.1" fill="#1c1917" />
    <circle
      cx="59"
      cy="13"
      r={rudolph ? 2.8 : 2}
      fill={rudolph ? "#ff2d4a" : "#3f2a17"}
      className={rudolph ? "xmas-rudolph-nose" : undefined}
    />
    {/* boynuzlar */}
    <g stroke="#5a3a1a" strokeWidth="1.8" strokeLinecap="round" fill="none">
      <path d="M48 8 L44 1 M45.5 4 L41 3.5 M46.5 5.5 L43 6.5" />
      <path d="M51 8 L53 0.5 M52.2 3.5 L56.5 2 M51.6 5.8 L55 5.5" />
    </g>
    {/* koşum: altın kayış ve çan */}
    <path d="M40 22 Q36 30 30 34" stroke="#f2b632" strokeWidth="2" fill="none" />
    <circle cx="40.5" cy="24.5" r="1.9" fill="#f2b632" />
    {/* ön bacaklar */}
    <g className="xmas-leg xmas-leg-a" stroke="#6b4423" strokeWidth="3.2" strokeLinecap="round">
      <line x1="37" y1="30" x2="44" y2="41" />
      <line x1="34" y1="31" x2="37" y2="44" />
    </g>
  </svg>
);

/** Sağa giden kızak; içinde el sallayan Noel Baba ve hediye çuvalı. */
const Sleigh: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 120 80" aria-hidden="true" className={className}>
    {/* hediye çuvalı ve paketler */}
    <ellipse cx="24" cy="38" rx="16" ry="15" fill="#7a4e2a" />
    <path d="M14 26 Q24 18 34 26" stroke="#5c3a1e" strokeWidth="2" fill="none" />
    <rect x="12" y="16" width="11" height="11" rx="1.5" fill="#2f9e6a" />
    <rect x="16.8" y="16" width="1.6" height="11" fill="#f2b632" />
    <rect x="24" y="12" width="10" height="13" rx="1.5" fill="#3b82f6" />
    <rect x="28.2" y="12" width="1.6" height="13" fill="#fffdf7" />
    {/* Noel Baba */}
    <ellipse cx="56" cy="38" rx="14" ry="15" fill="#c0213a" />
    <rect x="43" y="40" width="26" height="4" fill="#1c1917" />
    <rect x="53" y="39.5" width="6" height="5" rx="1" fill="#f2b632" />
    <g className="xmas-wave">
      <path d="M66 32 L78 16" stroke="#c0213a" strokeWidth="6" strokeLinecap="round" />
      <circle cx="79" cy="14" r="3.6" fill="#fffdf7" />
    </g>
    <circle cx="58" cy="18" r="8.5" fill="#f6c9a8" />
    <path d="M49 19 Q50 34 58 35 Q66 34 67 19 Q62 24 58 23 Q54 24 49 19 Z" fill="#fffdf7" />
    <circle cx="61" cy="16" r="1.1" fill="#1c1917" />
    <circle cx="64.5" cy="20" r="2" fill="#f19a8a" />
    <path d="M48 13 Q56 -3 70 8 L66 12 Q58 6 50 14 Z" fill="#c0213a" />
    <circle cx="71" cy="8" r="3.4" fill="#fffdf7" />
    <rect x="47" y="10.5" width="22" height="4.4" rx="2.2" fill="#fffdf7" transform="rotate(-6 58 12.7)" />
    {/* kızak gövdesi */}
    <path d="M6 44 H92 Q104 44 106 30 L112 28 Q114 58 90 60 H22 Q6 60 6 44 Z" fill="#b3122e" />
    <path d="M10 48 H90 Q100 48 104 38" stroke="#f2b632" strokeWidth="2.4" fill="none" />
    <circle cx="20" cy="53" r="2.2" fill="#f2b632" />
    <circle cx="50" cy="53" r="2.2" fill="#f2b632" />
    <circle cx="80" cy="53" r="2.2" fill="#f2b632" />
    {/* kızak ayakları */}
    <g stroke="#f2b632" strokeWidth="3" strokeLinecap="round" fill="none">
      <line x1="26" y1="60" x2="26" y2="70" />
      <line x1="80" y1="60" x2="80" y2="70" />
      <path d="M4 70 H100 Q112 70 114 60" />
    </g>
  </svg>
);

/* ─── Uçuş ─────────────────────────────────────────────────────────────────── */

const HO_LINES = ["Ho ho ho! 🎅", "Ho ho ho! 🎁", "Mutlu yıllar! 🎄"];
const HERD_COAT_COLORS = ["#d97706", "#0891b2", "#8b5cf6", "#db2777"];

function getFlightPointStyle(point: Flight["from"], prefix: "from" | "to") {
  const x = point.edge === "left"
    ? "calc(-100% - 1rem)"
    : point.edge === "right"
      ? "calc(100vw + 1rem)"
      : `${point.xVw}vw`;
  const y = point.edge === "top"
    ? "calc(-100% - 1rem)"
    : point.edge === "bottom"
      ? "calc(100vh + 1rem)"
      : `${point.yVh}vh`;
  return { [`--${prefix}-x`]: x, [`--${prefix}-y`]: y };
}

const FlightView: React.FC<{
  flight: Flight;
  onDone: () => void;
  onSantaClick: (x: number, y: number) => void;
}> = ({ flight, onDone, onSantaClick }) => {
  const rtl = flight.direction === "rtl";
  const sleigh = flight.kind === "sleigh";
  const deerCount = sleigh ? 4 : 3;
  const deerClass = sleigh ? "w-[44px] sm:w-[64px]" : "w-[30px] sm:w-[42px]";

  return (
    <div
      className={`xmas-flight ${rtl ? "xmas-flight-rtl" : "xmas-flight-ltr"} ${sleigh ? "" : "xmas-herd"}`}
      style={{
        top: 0,
        animationDuration: `${flight.durationMs}ms`,
        ...getFlightPointStyle(flight.from, "from"),
        ...getFlightPointStyle(flight.to, "to"),
      } as React.CSSProperties}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onDone();
      }}
    >
      <div className="xmas-bob relative">
        {/* Ekip: kızak arkada, geyikler önde; sağdan sola uçarken tümü aynalanır. */}
        <div className="flex items-end" style={rtl ? { transform: "scaleX(-1)" } : undefined}>
          {sleigh && (
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className="pointer-events-auto relative cursor-pointer border-0 bg-transparent p-0"
              onClick={(event) => onSantaClick(event.clientX, event.clientY)}
            >
              <span className="xmas-grand-trail" aria-hidden="true">
                <span className="xmas-trail-particle">✨</span>
                <span className="xmas-trail-particle">🎁</span>
                <span className="xmas-trail-light" />
                <span className="xmas-trail-particle">❄️</span>
                <span className="xmas-trail-particle">🍬</span>
                <span className="xmas-trail-light" />
                <span className="xmas-trail-particle">🎄</span>
              </span>
              <Sleigh className="relative z-10 block w-[96px] sm:w-[140px]" />
            </button>
          )}
          {sleigh && <span className="xmas-reins mb-[18px] w-3 sm:mb-[26px] sm:w-4" />}
          {Array.from({ length: deerCount }, (_, i) => (
            <Reindeer
              key={i}
              rudolph={i === deerCount - 1}
              coatColor={
                sleigh
                  ? undefined
                  : HERD_COAT_COLORS[(flight.id + i) % HERD_COAT_COLORS.length]
              }
              className={`${deerClass} -ml-1 block`}
            />
          ))}
        </div>

        {sleigh &&
          HO_LINES.map((line, i) => (
            <span
              key={line}
              className="xmas-ho"
              style={{
                [rtl ? "right" : "left"]: `${10 + i * 26}px`,
                animationDelay: `${Math.round(flight.durationMs * (0.14 + i * 0.24))}ms`,
              }}
            >
              {line}
            </span>
          ))}
      </div>
    </div>
  );
};

/**
 * Noel Baba'nın kızağı ve geyik sürüsü ara ara ekranın üstünden geçer. Tıklamayı engellemez;
 * yalnızca kızağa tıklanabilir (hediye konfetisi ve kocaman "HO HO HO!").
 * Kar yağışı gibi, azaltılmış hareket isteniyorsa ya da sekme gizliyse uçuş başlamaz.
 */
const SantaSleigh: React.FC = () => {
  const [flight, setFlight] = useState<Flight | null>(null);
  const [bigHo, setBigHo] = useState(0);
  const indexRef = useRef(0);
  const timerRef = useRef<number | undefined>(undefined);

  const schedule = useCallback(() => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (!shouldAnimateSnow({ reducedMotion: motion.matches, hidden: document.hidden })) {
        schedule();
        return;
      }
      setFlight(planFlight(indexRef.current, Math.random));
      indexRef.current += 1;
    }, nextFlightDelay(indexRef.current, Math.random));
  }, []);

  useEffect(() => {
    schedule();
    return () => window.clearTimeout(timerRef.current);
  }, [schedule]);

  useEffect(() => {
    if (!bigHo) return;
    const timeout = window.setTimeout(() => setBigHo(0), 2200);
    return () => window.clearTimeout(timeout);
  }, [bigHo]);

  const handleDone = useCallback(() => {
    setFlight(null);
    schedule();
  }, [schedule]);

  const handleSantaClick = useCallback(async (x: number, y: number) => {
    setBigHo((n) => n + 1);
    const { default: confetti } = await import("canvas-confetti");
    const origin = { x: x / window.innerWidth, y: y / window.innerHeight };
    confetti({ particleCount: 90, spread: 80, startVelocity: 38, origin, colors: [...CHRISTMAS_CONFETTI_COLORS] });
    confetti({ particleCount: 40, spread: 120, scalar: 1.6, shapes: ["circle"], origin, colors: [...CHRISTMAS_CONFETTI_COLORS] });
  }, []);

  return (
    <div aria-hidden="true" data-xmas-overlay="" className="pointer-events-none fixed inset-0 z-[2147483647] overflow-hidden">
      {flight && (
        <FlightView key={flight.id} flight={flight} onDone={handleDone} onSantaClick={handleSantaClick} />
      )}
      {bigHo > 0 && (
        <div key={bigHo} className="xmas-big-ho">
          HO HO HO! 🎅
        </div>
      )}
    </div>
  );
};

export default SantaSleigh;
