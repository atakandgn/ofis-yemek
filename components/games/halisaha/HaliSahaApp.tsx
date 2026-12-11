/**
 * Halı Saha — tam ekran oyun kabuğu.
 *
 * Ekranlar: ana menü → (bağlanıyor) → lobi → maç → maç sonu → lobi …
 * Hata durumları: sunucuya ulaşılamıyor (Tekrar Dene), bağlantı koptu (otomatik yeniden bağlanma),
 * lobiden atıldın, oyun başka sekmede açıldı.
 *
 * Meydan okuma penceresinden (ChallengeCenter) açılır; Kafa Topu ile aynı oturum ve davet akışını kullanır.
 */
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { RefreshCw, WifiOff, X } from "lucide-react";
import { getHaliSahaAudio } from "./audio/HaliSahaAudio";
import { HaliSahaClient, resultError } from "./net/HaliSahaClient";
import LobbyScreen from "./screens/LobbyScreen";
import MainMenu from "./screens/MainMenu";
import Wardrobe from "./screens/Wardrobe";
import MatchView from "./match/MatchView";
import EndScreen from "./match/EndScreen";
import { HsButton, useFullscreen } from "./ui";
import "./halisaha.css";

export type HaliSahaLaunch =
  | { mode: "menu" }
  | { mode: "create"; invite: number[] }
  | { mode: "join"; code: string };

export interface HaliSahaAppProps {
  token: string;
  user: { id: number; username: string };
  users: Array<{ id: number; username: string }>;
  launch: HaliSahaLaunch;
  onClose: () => void;
}

type Screen = "connecting" | "error" | "exit" | "menu" | "lobby" | "match" | "results";

const CenterCard: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="hs-pitch-bg relative flex h-full w-full items-center justify-center p-4">
    <div className="hs-vignette absolute inset-0" />
    <div className="hs-panel relative w-full max-w-md rounded-3xl p-8 text-center">{children}</div>
  </div>
);

const HaliSahaApp: React.FC<HaliSahaAppProps> = ({ token, user, users, launch, onClose }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<HaliSahaClient | null>(null);
  if (!clientRef.current) clientRef.current = new HaliSahaClient(token);
  const client = clientRef.current;
  const state = useSyncExternalStore(client.subscribe, client.getState);
  const audio = getHaliSahaAudio();
  const [fullscreen, toggleFullscreen] = useFullscreen(rootRef);
  const [busy, setBusy] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const launchHandled = useRef(false);

  // Bağlan, sesleri hazırla; kapanırken lobiden çık
  useEffect(() => {
    client.connect();
    void audio.load();
    document.documentElement.classList.add("hs-game-open");
    return () => {
      document.documentElement.classList.remove("hs-game-open");
      client.dispose();
      audio.stopAll();
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, [client, audio]);

  // Açılış isteği: lobi kur (+ davet gönder) ya da koda katıl
  useEffect(() => {
    if (launchHandled.current || state.status !== "connected") return;
    launchHandled.current = true;
    if (launch.mode === "create") {
      setBusy(true);
      void client.create().then(async (result) => {
        setBusy(false);
        if (!result.ok) setMenuError(resultError(result));
        else if (launch.invite.length) await client.invite(launch.invite);
      });
    } else if (launch.mode === "join") {
      setBusy(true);
      void client.join(launch.code).then((result) => {
        setBusy(false);
        if (!result.ok) setMenuError(resultError(result));
      });
    }
  }, [state.status, launch, client]);

  const selfId = state.selfId ?? user.id;
  const selfMember = state.lobby?.members.find((member) => member.userId === selfId);
  const selfName = selfMember?.name ?? users.find((candidate) => candidate.id === selfId)?.username ?? user.username ?? "";
  const selfInitials = selfName.slice(0, 2).toLocaleUpperCase("tr");
  const inMatch = Boolean(state.matchStart && client.match);
  let screen: Screen;
  if (state.exitReason) screen = "exit";
  else if (state.status === "failed") screen = "error";
  else if (state.status === "connecting" || state.status === "idle") screen = "connecting";
  else if (inMatch) screen = "match";
  else if (state.result) screen = "results";
  else if (state.lobby) screen = "lobby";
  else screen = busy ? "connecting" : "menu";

  // Menü/lobi müziği; maçta tribün uğultusu (MatchView yönetir)
  useEffect(() => {
    if (screen === "menu" || screen === "lobby") audio.startMusic();
    else if (screen === "match") audio.stopMusic();
  }, [screen, audio]);

  // Ekranlar arası yumuşak geçiş: şerit süpürmesi + yeni ekranın belirmesi
  const previousScreen = useRef<Screen | null>(null);
  useLayoutEffect(() => {
    if (previousScreen.current === screen) return;
    const first = previousScreen.current === null;
    previousScreen.current = screen;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    if (screenRef.current) {
      gsap.fromTo(screenRef.current, { opacity: 0, scale: 1.03, filter: "blur(6px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: first ? 0.6 : 0.5, ease: "power2.out", delay: first ? 0 : 0.12, clearProps: "filter,transform" });
    }
    if (!first && wipeRef.current) {
      const wipe = wipeRef.current;
      gsap.killTweensOf(wipe);
      gsap.fromTo(
        wipe,
        { xPercent: -130, x: 0, skewX: -12, autoAlpha: 1 },
        { xPercent: 130, duration: 0.75, ease: "power3.inOut", onComplete: () => { gsap.set(wipe, { autoAlpha: 0 }); } },
      );
    }
  }, [screen]);

  const leaveLobby = () => {
    client.leave();
    setMenuError(null);
  };

  const content = (() => {
    switch (screen) {
      case "connecting":
        return (
          <CenterCard>
            <div className="hs-spinner mx-auto" />
            <p className="mt-5 text-lg font-black">{busy ? "Lobi hazırlanıyor…" : "Sunucuya bağlanılıyor…"}</p>
            <p className="mt-1 text-sm text-white/55">Halı saha ışıkları yakılıyor</p>
          </CenterCard>
        );
      case "error":
        return (
          <CenterCard>
            <WifiOff className="mx-auto h-12 w-12 text-red-300" />
            <h2 className="hs-display mt-4 text-3xl">Bağlantı yok</h2>
            <p className="mt-2 text-sm text-white/70">{state.error ?? "Oyun sunucusuna ulaşılamadı."}</p>
            <div className="mt-6 flex justify-center gap-2">
              <HsButton variant="primary" onClick={() => { launchHandled.current = false; client.retry(); }} className="h-12 px-6" autoFocus>
                <RefreshCw className="h-4 w-4" /> Tekrar Dene
              </HsButton>
              <HsButton onClick={onClose} className="h-12 px-5">Kapat</HsButton>
            </div>
          </CenterCard>
        );
      case "exit":
        return (
          <CenterCard>
            <h2 className="hs-display text-3xl">{state.exitReason === "kicked" ? "Lobiden çıkarıldın" : "Başka sekmede açıldı"}</h2>
            <p className="mt-2 text-sm text-white/70">
              {state.exitReason === "kicked"
                ? "Host seni lobiden çıkardı. Tekrar davet edilirsen yeniden katılabilirsin."
                : "Halı Saha aynı hesapla başka bir sekmede açıldı. Bir kullanıcı aynı anda tek sekmeden oynayabilir."}
            </p>
            <div className="mt-6 flex justify-center gap-2">
              {state.exitReason === "kicked" && (
                <HsButton variant="primary" onClick={() => client.clearExit()} className="h-12 px-6">Ana menü</HsButton>
              )}
              <HsButton onClick={onClose} className="h-12 px-5">Kapat</HsButton>
            </div>
          </CenterCard>
        );
      case "match":
        return (
          <MatchView
            client={client}
            state={state}
            selfId={selfId}
            audio={audio}
            fullscreen={fullscreen}
            onToggleFullscreen={toggleFullscreen}
            onLeave={leaveLobby}
          />
        );
      case "results":
        return (
          <div className="hs-pitch-bg relative h-full w-full">
            <EndScreen result={state.result!} selfId={selfId} onBack={() => client.dismissResult()} />
          </div>
        );
      case "lobby":
        return (
          <LobbyScreen
            client={client}
            state={state}
            selfId={selfId}
            users={users}
            fullscreen={fullscreen}
            onToggleFullscreen={toggleFullscreen}
            onLeave={leaveLobby}
            onWardrobe={() => setWardrobeOpen(true)}
          />
        );
      default:
        return (
          <MainMenu
            busy={busy}
            error={menuError ?? state.notice}
            profile={state.profile}
            initials={selfInitials}
            onWardrobe={() => setWardrobeOpen(true)}
            onClose={onClose}
            onCreate={() => {
              setMenuError(null);
              client.clearNotice();
              setBusy(true);
              void client.create().then((result) => {
                setBusy(false);
                if (!result.ok) setMenuError(resultError(result));
              });
            }}
            onJoin={(code) => {
              setMenuError(null);
              client.clearNotice();
              setBusy(true);
              void client.join(code).then((result) => {
                setBusy(false);
                if (!result.ok) setMenuError(resultError(result));
              });
            }}
          />
        );
    }
  })();

  return (
    <div
      ref={rootRef}
      className="hs-root fixed inset-0 z-[1600] overflow-hidden"
      role="application"
      aria-label="Halı Saha"
      onPointerDown={() => audio.unlock()}
      onKeyDown={() => audio.unlock()}
    >
      <div ref={screenRef} key={screen} className="absolute inset-0">
        {content}
      </div>

      {wardrobeOpen && (screen === "menu" || screen === "lobby") && (
        <Wardrobe
          profile={state.profile}
          team={selfMember?.team ?? "red"}
          initials={selfInitials}
          matchRunning={state.lobby?.phase === "match"}
          powersMode={state.lobby ? state.lobby.settings.gameMode === "powers" : undefined}
          onChange={(patch) => client.setProfile(patch)}
          onClose={() => setWardrobeOpen(false)}
        />
      )}

      {state.status === "reconnecting" && screen !== "error" && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm" role="alert">
          <div className="hs-panel flex items-center gap-4 rounded-2xl px-6 py-5">
            <div className="hs-spinner" />
            <div>
              <p className="text-lg font-black">Bağlantı koptu</p>
              <p className="text-sm text-white/65">Yeniden bağlanılıyor; yerin korunuyor…</p>
            </div>
            <HsButton onClick={onClose} className="ml-2 h-9 w-9" aria-label="Kapat"><X className="h-4 w-4" /></HsButton>
          </div>
        </div>
      )}

      <div ref={wipeRef} className="hs-wipe absolute inset-y-0 -left-[30%] z-[70] w-[160%]" aria-hidden="true" />
    </div>
  );
};

export default HaliSahaApp;
