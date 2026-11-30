import React, { useEffect, useRef } from "react";
import { createFlakes, flakeCountFor, shouldAnimateSnow, stepFlakes, type Flake } from "./snowfall";

const MAX_DPR = 2;
const MAX_DT = 0.05;

/**
 * Hafif kar yağışı: tüm ekranı kaplayan, tıklamayı engellemeyen tuval.
 * Sekme gizliyken ya da kullanıcı azaltılmış hareket istiyorsa çizilmez.
 */
const Snowfall: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;
    let running = false;

    const clear = () => ctx.clearRect(0, 0, width, height);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = createFlakes(flakeCountFor(width, height), width, height, Math.random);
      if (!running) clear();
    };

    const draw = () => {
      clear();
      // Açık zeminde beyaz kar kaybolmasın diye taneciklere hafif buz mavisi kenar ver.
      const lightPage = !document.documentElement.classList.contains("dark");
      ctx.shadowColor = lightPage ? "rgba(120,160,185,0.85)" : "transparent";
      ctx.shadowBlur = lightPage ? 3 : 0;
      ctx.fillStyle = "#ffffff";
      for (const f of flakes) {
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, MAX_DT);
      last = now;
      stepFlakes(flakes, dt, width, height, now / 1000, Math.random);
      draw();
      frame = requestAnimationFrame(tick);
    };

    const sync = () => {
      const animate = shouldAnimateSnow({ reducedMotion: motion.matches, hidden: document.hidden });
      if (animate && !running) {
        running = true;
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!animate) {
        running = false;
        cancelAnimationFrame(frame);
        clear();
      }
    };

    resize();
    sync();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="xmas-snow"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[40] h-full w-full"
    />
  );
};

export default Snowfall;
