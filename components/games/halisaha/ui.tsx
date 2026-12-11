/**
 * Halı Saha ortak arayüz parçaları: sesli düğme, ping rozeti, seçim grubu, ses ayarları, tam ekran.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Maximize2, Minimize2, Music, Volume2 } from "lucide-react";
import { getHaliSahaAudio, type AudioSettings } from "./audio/HaliSahaAudio";

export function useUiSound() {
  const audio = getHaliSahaAudio();
  return {
    click: () => audio.play("click"),
    hover: () => audio.play("hover", { throttleMs: 60 }),
  };
}

type ButtonVariant = "primary" | "ghost" | "danger";

export const HsButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; silent?: boolean }
> = ({ variant = "ghost", silent, className = "", onClick, onMouseEnter, children, ...rest }) => {
  const sound = useUiSound();
  return (
    <button
      type="button"
      {...rest}
      onMouseEnter={(event) => {
        if (!silent && !rest.disabled) sound.hover();
        onMouseEnter?.(event);
      }}
      onClick={(event) => {
        if (!silent) sound.click();
        onClick?.(event);
      }}
      className={`hs-btn hs-btn-${variant} ${className}`}
    >
      {children}
    </button>
  );
};

export function pingTone(ping: number | null): { color: string; label: string } {
  if (ping === null) return { color: "#64748b", label: "—" };
  if (ping < 80) return { color: "#4ade80", label: `${ping} ms` };
  if (ping < 160) return { color: "#facc15", label: `${ping} ms` };
  return { color: "#f87171", label: `${ping} ms` };
}

export const PingBadge: React.FC<{ ping: number | null; connected?: boolean; compact?: boolean }> = ({ ping, connected = true, compact }) => {
  const tone = connected ? pingTone(ping) : { color: "#f87171", label: "kopuk" };
  const bars = !connected || ping === null ? 0 : ping < 80 ? 3 : ping < 160 ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-bold tabular-nums" style={{ color: tone.color }} title={`Ping: ${tone.label}`}>
      <span aria-hidden="true" className="flex items-end gap-[2px]">
        {[1, 2, 3].map((level) => (
          <span
            key={level}
            className="w-[3px] rounded-sm"
            style={{ height: 4 + level * 3, background: level <= bars ? tone.color : "rgba(255,255,255,0.15)" }}
          />
        ))}
      </span>
      {!compact && <span>{tone.label}</span>}
    </span>
  );
};

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  const sound = useUiSound();
  return (
    <div>
      <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-[color:var(--hs-text-dim)]">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex rounded-xl border border-white/10 bg-black/25 p-1">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => {
                if (active) return;
                sound.click();
                onChange(option.value);
              }}
              className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-black transition ${
                active ? "bg-[color:var(--hs-accent)] text-[#0c1a06] shadow-[0_4px_14px_rgba(198,244,50,0.3)]" : "text-white/70 enabled:hover:bg-white/10"
              } disabled:cursor-not-allowed`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function useAudioSettings(): [AudioSettings, (patch: Partial<AudioSettings>) => void] {
  const audio = getHaliSahaAudio();
  const [settings, setSettings] = useState(audio.current);
  useEffect(() => audio.onChange(setSettings), [audio]);
  const update = useCallback((patch: Partial<AudioSettings>) => audio.setVolumes(patch), [audio]);
  return [settings, update];
}

export const VolumeControls: React.FC = () => {
  const [settings, update] = useAudioSettings();
  const audio = getHaliSahaAudio();
  const row = (icon: React.ReactNode, label: string, key: keyof AudioSettings) => (
    <label className="flex items-center gap-3">
      <span className="flex w-24 items-center gap-2 text-xs font-bold text-white/80">
        {icon}
        {label}
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(settings[key] * 100)}
        onChange={(event) => update({ [key]: Number(event.target.value) / 100 })}
        onPointerUp={() => key === "sfx" && audio.play("kick")}
        className="hs-range flex-1"
        aria-label={`${label} seviyesi`}
      />
      <span className="w-9 text-right text-xs font-bold tabular-nums text-white/60">{Math.round(settings[key] * 100)}</span>
    </label>
  );
  return (
    <div className="space-y-3">
      {row(<Music className="h-4 w-4" />, "Müzik", "music")}
      {row(<Volume2 className="h-4 w-4" />, "Efektler", "sfx")}
    </div>
  );
};

export function useFullscreen(target: React.RefObject<HTMLElement | null>): [boolean, () => void] {
  const [active, setActive] = useState(Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void target.current?.requestFullscreen?.().catch(() => undefined);
  }, [target]);
  return [active, toggle];
}

export const FullscreenButton: React.FC<{ active: boolean; onToggle: () => void; className?: string }> = ({ active, onToggle, className = "" }) => (
  <HsButton onClick={onToggle} className={`h-10 w-10 ${className}`} aria-label={active ? "Tam ekrandan çık" : "Tam ekran"} title={active ? "Tam ekrandan çık" : "Tam ekran"}>
    {active ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
  </HsButton>
);

export const TEAM_META = {
  red: { label: "Kırmızı", color: "#e5484d", soft: "rgba(229,72,77,0.16)", glow: "rgba(229,72,77,0.45)" },
  blue: { label: "Mavi", color: "#3b82f6", soft: "rgba(59,130,246,0.16)", glow: "rgba(59,130,246,0.45)" },
  spectator: { label: "İzleyiciler", color: "#94a3b8", soft: "rgba(148,163,184,0.1)", glow: "rgba(148,163,184,0.3)" },
} as const;

export const ControlsHelp: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <ul className={`grid gap-2 text-xs text-white/75 ${compact ? "" : "sm:grid-cols-2"}`}>
    <li className="flex items-center gap-2"><span className="hs-kbd">W</span><span className="hs-kbd">A</span><span className="hs-kbd">S</span><span className="hs-kbd">D</span> / oklar — hareket</li>
    <li className="flex items-center gap-2"><span className="hs-kbd">Space</span><span className="hs-kbd">X</span> — şut (basılı tut)</li>
    <li className="flex items-center gap-2"><span className="hs-kbd">Enter</span> — sohbet</li>
    <li className="flex items-center gap-2"><span className="hs-kbd">Esc</span> — menü</li>
    <li className="flex items-center gap-2"><span className="hs-kbd">1</span>…<span className="hs-kbd">0</span> — ifade at (maç içi)</li>
    <li className="flex items-center gap-2">⚡ Özel Güçler: sahadaki balona ilk dokunan, balonun gücünü kazanır</li>
    <li className="flex items-center gap-2 sm:col-span-2">🎮 Gamepad: sol çubuk hareket, A / X / RT şut, Start menü</li>
  </ul>
);
