/**
 * Maç görünümü: Phaser oyununu barındırır ve üzerine React arayüzünü (skor, ping, sohbet,
 * Esc menüsü, gol/geri sayım katmanları, maç sonu) yerleştirir.
 *
 * Ölçekleme: tuval, cihaz piksel oranıyla (en çok 2×) çizilir ve CSS ile ekrana sığdırılır;
 * saha kamerada en-boy oranı korunarak yakınlaştırılır (bozulma yok, kenarlarda tribün görünür).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import Phaser from "phaser";
import { LogOut, Menu, Pause, Play, X } from "lucide-react";
import { EMOTE_KEYS } from "../../../../src/realtime/halisaha/cosmetics";
import { PLAYER_FLAG, type MatchEvent, type Snapshot } from "../../../../src/realtime/halisaha/protocol";
import { MatchChat } from "../ChatBox";
import type { HaliSahaAudio } from "../audio/HaliSahaAudio";
import { InputManager } from "../input/InputManager";
import type { HaliSahaClient, HaliSahaClientState } from "../net/HaliSahaClient";
import { ControlsHelp, FullscreenButton, HsButton, PingBadge, TEAM_META, VolumeControls } from "../ui";
import EndScreen from "./EndScreen";
import { Banner, CountdownOverlay, EmoteBar, GoalOverlay, PowerCard, Scoreboard, type GoalInfo } from "./Hud";
import { MatchScene } from "./MatchScene";

interface MatchViewProps {
  client: HaliSahaClient;
  state: HaliSahaClientState;
  selfId: number;
  audio: HaliSahaAudio;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onLeave: () => void;
}

const HUD_INSET_PX = 76;

/** 1…9, 0 (üst sıra ve sayı tuş takımı) → ifade sırası */
function emoteIndexFor(event: KeyboardEvent): number | null {
  const match = /^(?:Digit|Numpad)(\d)$/.exec(event.code);
  if (!match) return null;
  const index = EMOTE_KEYS.indexOf(match[1] as (typeof EMOTE_KEYS)[number]);
  return index >= 0 ? index : null;
}

const MatchView: React.FC<MatchViewProps> = ({ client, state, selfId, audio, fullscreen, onToggleFullscreen, onLeave }) => {
  const net = client.match!;
  const containerRef = useRef<HTMLDivElement>(null);
  const frameSink = useRef<{ snapshot: Snapshot | null }>({ snapshot: null });
  const inputRef = useRef<InputManager | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) setConfirmLeave(false);
  }, [menuOpen]);
  const [goal, setGoal] = useState<GoalInfo | null>(null);
  const [countdown, setCountdown] = useState<{ value: string; tick: number } | null>(null);
  const [banner, setBanner] = useState<{ title: string; subtitle?: string; tone?: "gold" | "neutral"; tick: number } | null>(null);
  const [emoteFlash, setEmoteFlash] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  const roster = [...net.roster.values()];
  const lobby = state.lobby;
  const isHost = lobby?.hostId === selfId;

  const later = useCallback((callback: () => void, delay: number) => {
    timers.current.push(window.setTimeout(callback, delay));
  }, []);

  const handleHudEvent = useCallback((event: MatchEvent) => {
    const now = Date.now();
    // Sayaç yazısı ~1 sn'de söner; sonra DOM'dan da kalksın (ekran okuyucu eski yazıyı okumasın)
    const showCountdown = (value: string) => {
      setCountdown({ value, tick: now });
      later(() => setCountdown((current) => (current?.tick === now ? null : current)), 1100);
    };
    switch (event.type) {
      case "goal": {
        const name = (id: number | null) => (id === null ? null : net.roster.get(id)?.name ?? null);
        setGoal({ key: now, team: event.team, scorer: name(event.scorerId), assist: name(event.assistId), ownGoal: event.ownGoal });
        later(() => setGoal((current) => (current?.key === now ? null : current)), 3200);
        break;
      }
      case "countdown":
        showCountdown(String(event.seconds));
        break;
      case "whistle":
        if (event.kind === "start") showCountdown("BAŞLA!");
        if (event.kind === "end") {
          setBanner({ title: "Maç bitti", subtitle: "Son düdük!", tick: now });
          later(() => setBanner(null), 2600);
        }
        break;
      case "overtime":
        setBanner({ title: "Altın gol!", subtitle: "Berabere — ilk golü atan kazanır", tone: "gold", tick: now });
        later(() => setBanner(null), 2800);
        break;
      case "resumed":
        showCountdown("DEVAM!");
        break;
      default:
        break;
    }
  }, [later, net]);
  const hudHandlerRef = useRef(handleHudEvent);
  hudHandlerRef.current = handleHudEvent;

  // Phaser oyununu kur / yık
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const input = new InputManager();
    inputRef.current = input;
    // Piksel oranı (en fazla 2): tarayıcı yakınlaştırması / monitör değişince güncellenir
    const readDpr = () => Math.min(2, window.devicePixelRatio || 1);
    let dpr = readDpr();
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const scene = new MatchScene({
      client,
      net,
      input,
      audio,
      selfId,
      reducedMotion,
      hudInsetPx: HUD_INSET_PX,
      onHudEvent: (event) => hudHandlerRef.current(event),
      frameSink: frameSink.current,
    });
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: container,
      backgroundColor: "#07130c",
      banner: false,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      render: { antialias: true, powerPreference: "high-performance" },
      scale: { mode: Phaser.Scale.NONE, width: width * dpr, height: height * dpr, zoom: 1 / dpr },
      callbacks: { preBoot: (bootGame) => bootGame.registry.set("dpr", dpr) },
      scene: [scene],
    });
    const unsubscribe = client.onMatchEvent((event, immediate) => scene.handleEvent(event.e, immediate));
    const applySize = () => {
      dpr = readDpr();
      game.registry.set("dpr", dpr);
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      game.scale.resize(w * dpr, h * dpr);
      game.scale.setZoom(1 / dpr);
    };
    const observer = new ResizeObserver(applySize);
    observer.observe(container);
    // DPR değişimi boyut değiştirmeden de olabilir: çözünürlük sorgusunu dinle
    let dprQuery: MediaQueryList | null = null;
    const onDprChange = () => {
      applySize();
      watchDpr();
    };
    const watchDpr = () => {
      dprQuery?.removeEventListener("change", onDprChange);
      dprQuery = window.matchMedia?.(`(resolution: ${window.devicePixelRatio || 1}dppx)`) ?? null;
      dprQuery?.addEventListener("change", onDprChange);
    };
    watchDpr();
    audio.stopMusic();
    audio.startAmbience();
    return () => {
      unsubscribe();
      observer.disconnect();
      dprQuery?.removeEventListener("change", onDprChange);
      input.dispose();
      inputRef.current = null;
      game.destroy(true);
      audio.stopAmbience();
    };
  }, [client, net, audio, selfId]);

  // Skor tablosu: sahnenin çizdiği anın anlık görüntüsünü 10 Hz okur
  useEffect(() => {
    const timer = window.setInterval(() => setSnapshot(frameSink.current.snapshot), 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

  // Menü açıkken oyuncu hareket etmez (oyun diğerleri için devam eder)
  useEffect(() => {
    inputRef.current?.setEnabled(!menuOpen && !state.result);
  }, [menuOpen, state.result]);

  const sendEmote = useCallback((index: number) => {
    if (!client.emote(index)) return;
    setEmoteFlash(index);
    later(() => setEmoteFlash((current) => (current === index ? null : current)), 250);
  }, [client, later]);

  // Klavye: Enter sohbet, Esc menü, 1…0 ifadeler; gamepad Start da menüyü açar
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (state.result) return;
      const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
      const emoteIndex = !typing && !menuOpen && !event.repeat ? emoteIndexFor(event) : null;
      if (emoteIndex !== null) {
        event.preventDefault();
        sendEmote(emoteIndex);
        return;
      }
      if (event.key === "Escape" && !typing) {
        event.preventDefault();
        setMenuOpen((open) => !open);
        audio.play("click");
      } else if (event.key === "Enter" && !typing && !menuOpen) {
        event.preventDefault();
        setChatOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    if (inputRef.current) inputRef.current.onGamepadMenu = () => setMenuOpen((open) => !open);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, state.result, audio, sendEmote]);

  const paused = snapshot?.ph === "paused";
  const pausedWaiting = paused && snapshot?.pt === 0;
  const ownPing = lobby?.members.find((member) => member.userId === selfId)?.ping ?? state.ping;
  const spectator = !net.isPlayer;
  const selfTeam = net.selfTeam;
  const selfRow = snapshot?.p.find((row) => row[0] === selfId) ?? null;
  const selfEntry = net.roster.get(selfId);
  const emoteCooldown = useCallback(() => client.emoteCooldown(), [client]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#07130c]">
      <div ref={containerRef} className="absolute inset-0" />
      <div className="hs-vignette absolute inset-0" />

      <Scoreboard snapshot={snapshot} roster={roster} members={lobby?.members ?? []} durationMin={state.matchStart?.settings.durationMin ?? lobby?.settings.durationMin ?? 3} selfId={selfId} />

      {/* Sağ üst: ping + tam ekran + menü (dar ekranda ping sağ alt köşeye iner, skorla çakışmasın) */}
      <div className="absolute right-3 top-3 z-20 flex items-center gap-2">
        <div className="hs-panel hidden h-10 items-center rounded-xl px-3 min-[1000px]:flex">
          <PingBadge ping={ownPing ?? null} />
        </div>
        <FullscreenButton active={fullscreen} onToggle={onToggleFullscreen} />
        <HsButton onClick={() => setMenuOpen(true)} className="h-10 w-10" aria-label="Menü (Esc)" title="Menü (Esc)">
          <Menu className="h-4 w-4" />
        </HsButton>
      </div>
      <div className={`hs-panel pointer-events-none absolute right-3 z-20 flex h-9 items-center rounded-xl px-3 min-[1000px]:hidden ${spectator ? "bottom-3" : "bottom-[108px]"}`}>
        <PingBadge ping={ownPing ?? null} />
      </div>

      {/* Sol üst: takım / izleyici rozeti */}
      {/* Geniş ekranda sol üstte; daha darda skor tablosuyla çakışmasın diye onun altında */}
      <div className="pointer-events-none absolute left-3 top-[64px] z-20 min-[1360px]:top-3">
        {spectator ? (
          <span className="rounded-xl bg-black/60 px-3 py-2 text-xs font-black uppercase tracking-widest text-white/80">👁 İzleyici</span>
        ) : selfTeam ? (
          <span className="rounded-xl px-3 py-2 text-xs font-black uppercase tracking-widest backdrop-blur-sm" style={{ background: `linear-gradient(${TEAM_META[selfTeam].soft}, ${TEAM_META[selfTeam].soft}), rgba(0, 0, 0, 0.6)`, color: TEAM_META[selfTeam].color, border: `1px solid ${TEAM_META[selfTeam].glow}` }}>
            {TEAM_META[selfTeam].label} takım · {selfTeam === "red" ? "sağa hücum →" : "← sola hücum"}
          </span>
        ) : null}
      </div>

      {selfEntry && selfRow && (
        <PowerCard character={selfEntry.character} power={selfRow[7] || null} powerLeft={selfRow[8]} frozen={(selfRow[5] & PLAYER_FLAG.frozen) !== 0} />
      )}
      {!spectator && !state.result && <EmoteBar cooldown={emoteCooldown} onEmote={sendEmote} flash={emoteFlash} />}

      {goal && <GoalOverlay goal={goal} />}
      {countdown && !goal && <CountdownOverlay value={countdown.value} tick={countdown.tick} />}
      {banner && <Banner {...banner} />}
      {pausedWaiting && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/45 backdrop-blur-[2px]">
          <p className="hs-display text-6xl">Duraklatıldı</p>
          <p className="mt-2 text-sm font-bold text-white/70">{isHost ? "Herkes hazır olunca maçı devam ettir." : "Host maçı duraklattı. Birazdan devam edecek."}</p>
          {isHost && (
            <HsButton variant="primary" onClick={() => void client.pause(false)} className="mt-5 h-12 px-6">
              <Play className="h-4 w-4 fill-current" /> Devam et
            </HsButton>
          )}
        </div>
      )}

      <MatchChat messages={state.chat} selfId={selfId} open={chatOpen} onOpenChange={setChatOpen} onSend={(text) => client.chat(text)} />

      {menuOpen && !state.result && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" onClick={() => setMenuOpen(false)}>
          <div className="hs-panel w-full max-w-md rounded-3xl p-6" role="dialog" aria-modal="true" aria-label="Oyun menüsü" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="hs-display text-2xl">Menü</h2>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Menüyü kapat" className="grid h-9 w-9 place-items-center rounded-lg text-white/60 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 rounded-xl bg-white/5 px-3 py-2 text-xs text-white/60">Oyun herkes için devam ediyor; menü açıkken oyuncun yerinde durur.</p>
            <VolumeControls />
            <div className="my-4 h-px bg-white/10" />
            <ControlsHelp compact />
            <div className="mt-5 grid gap-2">
              {isHost && (
                <HsButton onClick={() => void client.pause(!paused).then(() => setMenuOpen(false))} className="h-11">
                  {paused ? <><Play className="h-4 w-4" /> Maçı devam ettir</> : <><Pause className="h-4 w-4" /> Maçı duraklat (herkes için)</>}
                </HsButton>
              )}
              <HsButton onClick={onToggleFullscreen} className="h-11">{fullscreen ? "Tam ekrandan çık" : "Tam ekran"}</HsButton>
              {confirmLeave ? (
                // Oyun içi onay: tarayıcının confirm penceresi tam ekranı bozar
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-red-400/30 bg-red-500/10 p-2" role="alertdialog" aria-label="Ayrılma onayı">
                  <p className="col-span-2 px-1 py-1 text-center text-sm font-bold text-red-100">Maçtan ve lobiden ayrılıyorsun. Emin misin?</p>
                  <HsButton onClick={() => setConfirmLeave(false)} className="h-11">Vazgeç</HsButton>
                  <HsButton variant="danger" onClick={onLeave} className="h-11" autoFocus>
                    <LogOut className="h-4 w-4" /> Evet, ayrıl
                  </HsButton>
                </div>
              ) : (
                <HsButton variant="danger" onClick={() => setConfirmLeave(true)} className="h-11">
                  <LogOut className="h-4 w-4" /> Maçtan ayrıl
                </HsButton>
              )}
            </div>
          </div>
        </div>
      )}

      {state.result && <EndScreen result={state.result} selfId={selfId} onBack={() => client.dismissResult()} />}
    </div>
  );
};

export default MatchView;
