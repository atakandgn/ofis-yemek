/**
 * Animasyonlu ana menü: arka planda kendi kendine top kovalayan mini oyuncular (canvas),
 * GSAP ile harf harf düşen logo ve sırayla beliren düğmeler.
 */
import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { LogIn, Plus, Settings2, X } from "lucide-react";
import { FACES, HATS, SUITS, type HaliSahaProfile } from "../../../../src/realtime/halisaha/cosmetics";
import { ControlsHelp, HsButton, VolumeControls } from "../ui";
import { AvatarCanvas } from "./Wardrobe";

interface MainMenuProps {
  busy: boolean;
  error: string | null;
  profile: HaliSahaProfile;
  initials: string;
  onWardrobe: () => void;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onClose: () => void;
}

/** Arka plan: yukarıdan görünen sahada top peşinde koşan diskler. */
function useMenuBackground(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const ball = { x: width / 2, y: height / 2, vx: 2, vy: 1.2 };
    const players = Array.from({ length: 6 }, (_, index) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 0,
      vy: 0,
      color: index % 2 === 0 ? "#e5484d" : "#3b82f6",
      speed: 0.09 + Math.random() * 0.05,
    }));
    const trail: Array<{ x: number; y: number }> = [];
    let frame = 0;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      // Saha çizgileri
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 3;
      ctx.strokeRect(40, 40, width - 80, height - 80);
      ctx.beginPath();
      ctx.moveTo(width / 2, 40);
      ctx.lineTo(width / 2, height - 40);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, Math.min(width, height) * 0.14, 0, Math.PI * 2);
      ctx.stroke();

      if (!reduced) {
        for (const player of players) {
          const dx = ball.x - player.x;
          const dy = ball.y - player.y;
          const distance = Math.hypot(dx, dy) || 1;
          player.vx = (player.vx + (dx / distance) * player.speed) * 0.965;
          player.vy = (player.vy + (dy / distance) * player.speed) * 0.965;
          player.x += player.vx;
          player.y += player.vy;
          if (distance < 26) {
            ball.vx += (dx / distance) * 3.2 + (Math.random() - 0.5) * 2;
            ball.vy += (dy / distance) * 3.2 + (Math.random() - 0.5) * 2;
          }
        }
        ball.x += ball.vx;
        ball.y += ball.vy;
        ball.vx *= 0.985;
        ball.vy *= 0.985;
        if (ball.x < 50 || ball.x > width - 50) ball.vx *= -1;
        if (ball.y < 50 || ball.y > height - 50) ball.vy *= -1;
        ball.x = Math.max(50, Math.min(width - 50, ball.x));
        ball.y = Math.max(50, Math.min(height - 50, ball.y));
      }
      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 14) trail.shift();
      trail.forEach((point, index) => {
        ctx.fillStyle = `rgba(255,246,213,${(index / trail.length) * 0.12})`;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4 + index * 0.3, 0, Math.PI * 2);
        ctx.fill();
      });
      for (const player of players) {
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.arc(player.x + 3, player.y + 4, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = player.color;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(player.x, player.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 8, 0, Math.PI * 2);
      ctx.fill();
      frame = window.requestAnimationFrame(draw);
    };
    frame = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [canvasRef]);
}

const MainMenu: React.FC<MainMenuProps> = ({ busy, error, profile, initials, onWardrobe, onCreate, onJoin, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [code, setCode] = useState("");
  const [panel, setPanel] = useState<"none" | "settings">("none");
  useMenuBackground(canvasRef);

  useEffect(() => {
    const context = gsap.context(() => {
      gsap.from(".hs-logo-letter", { yPercent: -140, opacity: 0, rotate: -12, duration: 0.9, ease: "bounce.out", stagger: 0.05 });
      gsap.from(".hs-menu-item", { y: 28, opacity: 0, duration: 0.55, ease: "back.out(1.8)", stagger: 0.08, delay: 0.45 });
      gsap.to(".hs-logo-ball", { rotate: 360, duration: 6, ease: "none", repeat: -1 });
    }, rootRef);
    return () => context.revert();
  }, []);

  const submitJoin = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length >= 4) onJoin(trimmed);
  };

  return (
    <div ref={rootRef} className="hs-pitch-bg relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-4">
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      <div className="hs-vignette absolute inset-0" />

      {/* .hs-btn "position: relative" taşıdığı için konumlandırma sarmalayıcıda */}
      <div className="absolute right-4 top-4 z-[2]">
        <HsButton onClick={onClose} className="h-11 w-11" aria-label="Halı Saha'yı kapat" title="Kapat">
          <X className="h-5 w-5" />
        </HsButton>
      </div>

      <div className="relative z-[1] flex w-full max-w-md flex-col items-center">
        <div className="mb-1 text-[11px] font-black uppercase tracking-[0.4em] text-[color:var(--hs-accent)] hs-menu-item">Foody Arena sunar</div>
        <h1 className="hs-display flex items-center text-6xl text-white drop-shadow-[0_8px_0_rgba(0,0,0,0.35)] sm:text-7xl" aria-label="Halı Saha">
          {"HALI".split("").map((letter, index) => (
            <span key={`a${index}`} className="hs-logo-letter inline-block">{letter}</span>
          ))}
          <span className="hs-logo-ball mx-2 inline-block text-5xl sm:text-6xl" aria-hidden="true">⚽</span>
          {"SAHA".split("").map((letter, index) => (
            <span key={`b${index}`} className="hs-logo-letter inline-block text-[color:var(--hs-accent)]">{letter}</span>
          ))}
        </h1>
        <p className="hs-menu-item mt-2 text-center text-sm font-semibold text-white/70">Yukarıdan bakışlı online futbol · 1v1'den 5v5'e · ⚡ Özel Güçler</p>

        <div className="mt-8 w-full space-y-3">
          <div className="hs-menu-item">
            <HsButton variant="primary" disabled={busy} onClick={onCreate} className="h-14 w-full text-lg">
              <Plus className="h-5 w-5" /> {busy ? "Hazırlanıyor…" : "Lobi Kur"}
            </HsButton>
          </div>
          <form onSubmit={submitJoin} className="hs-menu-item flex gap-2">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
              placeholder="LOBİ KODU"
              aria-label="Lobi kodu"
              className="h-12 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/60 px-4 backdrop-blur-sm text-center text-lg font-black tracking-[0.3em] text-white outline-none placeholder:text-white/30 focus:border-[color:var(--hs-accent)]"
            />
            <HsButton type="submit" disabled={busy || code.trim().length < 4} className="h-12 px-5">
              <LogIn className="h-4 w-4" /> Katıl
            </HsButton>
          </form>
          <div className="hs-menu-item">
            <HsButton onClick={onWardrobe} className="h-14 w-full justify-start px-3 text-left">
              <AvatarCanvas size={46} team="red" hat={profile.hat} face={profile.face} suit={profile.suit} initials={initials} className="-my-2 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black">Kostüm dolabı</span>
                <span className="block truncate text-[11px] font-bold text-white/55">
                  {profile.suit && profile.suit !== "none" ? `${SUITS.find((suit) => suit.id === profile.suit)?.name ?? ""} · ` : ""}
                  {HATS.find((hat) => hat.id === profile.hat)?.name ?? "Şapkasız"} · {FACES.find((face) => face.id === profile.face)?.name ?? "Sade"}
                </span>
              </span>
            </HsButton>
          </div>
          <div className="hs-menu-item">
            <HsButton onClick={() => setPanel(panel === "settings" ? "none" : "settings")} className="h-11 w-full" aria-expanded={panel === "settings"}>
              <Settings2 className="h-4 w-4" /> Ayarlar ve kontroller
            </HsButton>
          </div>
          {error && (
            <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-center text-sm font-bold text-red-200">
              {error}
            </p>
          )}
          {panel === "settings" && (
            <div className="hs-panel space-y-4 rounded-2xl p-4">
              <VolumeControls />
              <div className="h-px bg-white/10" />
              <ControlsHelp />
            </div>
          )}
        </div>
        <p className="hs-menu-item mt-8 text-center text-xs text-white/45">
          Arkadaşlarını lobiye davet et ya da lobi kodunu paylaş. Maçlar sunucuda hesaplanır: herkes aynı maçı görür.
        </p>
      </div>
    </div>
  );
};

export default MainMenu;
