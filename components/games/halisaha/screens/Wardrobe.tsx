/**
 * Dolap: karakter (özel güç) ve kostüm (şapka + yüz) seçimi.
 *
 * Seçim anında kaydedilir (sunucuda, kullanıcı başına) ve lobideki herkes yeni görünümü görür.
 * Maç sürerken yapılan değişiklik bir sonraki maçta geçerli olur.
 * Önizlemeler oyundaki dokularla aynı çizim kodunu (match/avatar.ts) kullanır.
 */
import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Check, Shirt, X, Zap } from "lucide-react";
import {
  CHARACTERS,
  FACES,
  HATS,
  characterById,
  type FaceId,
  type HaliSahaProfile,
  type HatId,
} from "../../../../src/realtime/halisaha/cosmetics";
import type { LobbyTeam } from "../../../../src/realtime/halisaha/protocol";
import { paintAvatar, teamColors } from "../match/avatar";
import { HsButton, useUiSound } from "../ui";

/** Kostümlü oyuncu önizlemesi (canvas). */
export const AvatarCanvas: React.FC<{
  size: number;
  team: LobbyTeam;
  hat: HatId;
  face: FaceId;
  initials?: string;
  className?: string;
}> = ({ size, team, hat, face, initials, className = "" }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) paintAvatar(ref.current, size, { colors: teamColors(team), hat, face, initials });
  }, [size, team, hat, face, initials]);
  return <canvas ref={ref} aria-hidden="true" className={className} style={{ width: size, height: size }} />;
};

type Tab = "character" | "hat" | "face";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "character", label: "Karakter" },
  { id: "hat", label: "Şapka" },
  { id: "face", label: "Yüz" },
];

interface WardrobeProps {
  profile: HaliSahaProfile;
  team: LobbyTeam;
  initials: string;
  /** Maç sürüyorsa: değişiklik sonraki maçta geçerli olur. */
  matchRunning?: boolean;
  powersMode?: boolean;
  onChange: (patch: Partial<HaliSahaProfile>) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const Wardrobe: React.FC<WardrobeProps> = ({ profile, team, initials, matchRunning, powersMode, onChange, onClose }) => {
  const [tab, setTab] = useState<Tab>("character");
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const sound = useUiSound();
  const character = characterById(profile.character);

  useEffect(() => {
    if (panelRef.current) gsap.fromTo(panelRef.current, { y: 30, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.6)" });
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const choose = async (patch: Partial<HaliSahaProfile>) => {
    sound.click();
    setError(null);
    if (previewRef.current) gsap.fromTo(previewRef.current, { scale: 0.82, rotate: -6 }, { scale: 1, rotate: 0, duration: 0.5, ease: "elastic.out(1, 0.45)" });
    const result = await onChange(patch);
    if (!result.ok) setError(result.error ?? "Kaydedilemedi");
  };

  const option = (selected: boolean, key: string, onClick: () => void, children: React.ReactNode, accent?: string) => (
    <button
      key={key}
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`relative flex flex-col items-center gap-1 rounded-2xl border p-2.5 text-center transition hover:-translate-y-0.5 ${
        selected ? "border-[color:var(--hs-accent)] bg-white/[0.09]" : "border-white/10 bg-black/25 hover:border-white/25"
      }`}
      style={selected && accent ? { borderColor: accent, boxShadow: `0 0 18px ${accent}55` } : undefined}
    >
      {selected && (
        <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-[color:var(--hs-accent)] text-[#0c1a06]">
          <Check className="h-3.5 w-3.5" />
        </span>
      )}
      {children}
    </button>
  );

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Karakter ve kostüm"
        onClick={(event) => event.stopPropagation()}
        className="hs-panel flex max-h-[min(720px,calc(100vh-1.5rem))] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <h2 className="hs-display flex items-center gap-2 text-2xl"><Shirt className="h-6 w-6 text-[color:var(--hs-accent)]" /> Dolap</h2>
          <button type="button" onClick={onClose} aria-label="Dolabı kapat" className="grid h-9 w-9 place-items-center rounded-lg text-white/60 hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[250px_1fr]">
          {/* Önizleme */}
          <aside className="flex flex-col items-center gap-3 border-b border-white/10 p-5 md:border-b-0 md:border-r">
            <div ref={previewRef} className="relative grid h-[150px] w-[150px] place-items-center rounded-full" style={{ background: `radial-gradient(circle, ${character.color}33, transparent 70%)` }}>
              <AvatarCanvas size={150} team={team} hat={profile.hat} face={profile.face} initials={initials} />
            </div>
            <div className="text-center">
              <p className="text-lg font-black">{character.emoji} {character.name}</p>
              <p className="mt-1 flex items-center justify-center gap-1 text-xs font-black uppercase tracking-wider" style={{ color: character.color }}>
                <Zap className="h-3.5 w-3.5" /> {character.powerName}
              </p>
              <p className="mt-1 text-xs text-white/65">{character.powerDescription}</p>
            </div>
            <p className="rounded-xl bg-white/5 px-3 py-2 text-center text-[11px] text-white/55">
              {powersMode === false
                ? "Güçler yalnızca ⚡ Özel Güçler modunda çalışır; kostümler her modda görünür."
                : "Özel Güçler modunda sahadaki ⚡ balona dokununca karakterinin gücü açılır."}
              {matchRunning ? " Değişiklik bir sonraki maçta geçerli olur." : ""}
            </p>
            {error && <p role="alert" className="text-xs font-bold text-amber-300">{error}</p>}
          </aside>

          {/* Seçenekler */}
          <section className="flex min-h-0 flex-col">
            <div role="tablist" aria-label="Dolap bölümleri" className="flex gap-1 px-4 pt-4">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => { sound.click(); setTab(item.id); }}
                  className={`rounded-xl px-4 py-2 text-sm font-black transition ${tab === item.id ? "bg-[color:var(--hs-accent)] text-[#0c1a06]" : "text-white/70 hover:bg-white/10"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="hs-scroll min-h-0 flex-1 overflow-y-auto p-4">
              {tab === "character" && (
                <div role="radiogroup" aria-label="Karakter" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {CHARACTERS.map((item) =>
                    option(
                      profile.character === item.id,
                      item.id,
                      () => void choose({ character: item.id }),
                      <>
                        <span className="text-4xl leading-none" aria-hidden="true">{item.emoji}</span>
                        <span className="text-sm font-black">{item.name}</span>
                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: item.color }}>{item.powerName}</span>
                        <span className="text-[11px] leading-snug text-white/60">{item.powerDescription}</span>
                      </>,
                      item.color,
                    ),
                  )}
                </div>
              )}
              {tab === "hat" && (
                <div role="radiogroup" aria-label="Şapka" className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {HATS.map((item) =>
                    option(
                      profile.hat === item.id,
                      item.id,
                      () => void choose({ hat: item.id }),
                      <>
                        <AvatarCanvas size={72} team={team} hat={item.id} face={profile.face} initials={initials} />
                        <span className="text-xs font-black">{item.name}</span>
                      </>,
                    ),
                  )}
                </div>
              )}
              {tab === "face" && (
                <div role="radiogroup" aria-label="Yüz aksesuarı" className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {FACES.map((item) =>
                    option(
                      profile.face === item.id,
                      item.id,
                      () => void choose({ face: item.id }),
                      <>
                        <AvatarCanvas size={72} team={team} hat={profile.hat} face={item.id} initials={initials} />
                        <span className="text-xs font-black">{item.name}</span>
                      </>,
                    ),
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        <footer className="flex justify-end border-t border-white/10 px-5 py-3">
          <HsButton variant="primary" onClick={onClose} className="h-11 px-6">Tamam</HsButton>
        </footer>
      </div>
    </div>
  );
};

export default Wardrobe;
