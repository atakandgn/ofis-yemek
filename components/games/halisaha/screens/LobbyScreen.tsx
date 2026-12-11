/**
 * Lobi ekranı.
 *  - Sütunlar: Kırmızı | İzleyiciler | Mavi. Oyuncu kendi ismine tıklayınca takım değiştirir;
 *    kartlar sürükle-bırak ile taşınabilir (host herkesi, oyuncu kendini).
 *  - Host: taç ikonu, ayarlar (mod / süre / gol limiti / saha), oyuncuyu takıma atama, lobiden atma.
 *  - "Maçı Başlat" yalnızca host'ta; takımlarda 1–5 kişi (fark en fazla 1) ve herkes hazırsa aktif.
 *  - Oyuncu kartları kostümlü avatarı gösterir; "Dolap" ile kostüm seçilir; host saha temasını seçer.
 *  - Davet paneli: Kafa Topu'daki gibi ekip arkadaşına davet gönder (anlık bildirim) + davet linki.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { Check, Copy, Crown, Link2, LogOut, MoreVertical, Play, Search, Send, Shirt, UserPlus, Users, X } from "lucide-react";
import { LOBBY, PITCH_THEMES } from "../../../../src/realtime/halisaha/config";
import { PITCH_PALETTES } from "../match/themes";
import type { LobbyMemberView, LobbySettings, LobbyTeam } from "../../../../src/realtime/halisaha/protocol";
import { createField } from "../../../../src/realtime/halisaha/physics";
import { LobbyChat } from "../ChatBox";
import { prewarmFieldTextures } from "../match/textures";
import type { HaliSahaClient, HaliSahaClientState } from "../net/HaliSahaClient";
import { FullscreenButton, HsButton, PingBadge, Segmented, TEAM_META, VolumeControls } from "../ui";
import { AvatarCanvas } from "./Wardrobe";

gsap.registerPlugin(Flip);

interface LobbyScreenProps {
  client: HaliSahaClient;
  state: HaliSahaClientState;
  selfId: number;
  users: Array<{ id: number; username: string }>;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onLeave: () => void;
  onWardrobe: () => void;
}

const MAX_PER_TEAM = LOBBY.maxPerTeam;

/** Saha teması seçici: küçük saha önizlemeleri; yalnızca host değiştirir, herkes seçileni görür. */
const ThemePicker: React.FC<{
  value: LobbySettings["theme"];
  disabled: boolean;
  onChange: (value: LobbySettings["theme"]) => void;
}> = ({ value, disabled, onChange }) => {
  const current = PITCH_THEMES.find((theme) => theme.id === value) ?? PITCH_THEMES[0];
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <p className="text-[11px] font-black uppercase tracking-[0.18em] text-white/55">Saha teması</p>
        <p className="truncate text-[11px] font-semibold text-white/50">{current.description}</p>
      </div>
      <div role="radiogroup" aria-label="Saha teması" className="grid grid-cols-4 gap-1.5">
        {PITCH_THEMES.map((theme) => {
          const selected = theme.id === value;
          return (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled && !selected}
              title={`${theme.name}: ${theme.description}`}
              onClick={() => !disabled && onChange(theme.id)}
              className={`group relative overflow-hidden rounded-lg border text-left transition ${
                selected ? "border-[color:var(--hs-accent)] ring-1 ring-[color:var(--hs-accent)]" : "border-white/10 enabled:hover:border-white/35"
              } ${disabled ? "cursor-default" : ""} disabled:opacity-45`}
            >
              <span className="block h-9 w-full" style={{ background: PITCH_PALETTES[theme.id].preview }} aria-hidden="true" />
              <span className="absolute left-1 top-0.5 text-sm drop-shadow" aria-hidden="true">{theme.emoji}</span>
              <span className="block truncate bg-black/55 px-1 py-0.5 text-[10px] font-bold leading-tight">{theme.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
const DRAG_TYPE = "application/x-halisaha-member";

function inviteLink(code: string): string {
  return `${window.location.origin}/?halisaha=${code}`;
}

const MemberChip: React.FC<{
  member: LobbyMemberView;
  isSelf: boolean;
  canDrag: boolean;
  canManage: boolean;
  onSelfClick: () => void;
  onManage: (anchor: HTMLElement) => void;
}> = ({ member, isSelf, canDrag, canManage, onSelfClick, onManage }) => {
  const showReady = member.team !== "spectator";
  return (
    <li
      data-flip-id={`m-${member.userId}`}
      className={`hs-chip group relative flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition ${
        isSelf ? "border-[color:var(--hs-accent)]/70 bg-white/[0.07]" : "border-white/10 bg-black/25"
      } ${showReady && member.ready ? "hs-ready-glow" : ""} ${!member.connected ? "opacity-55" : ""}`}
      draggable={canDrag}
      onDragStart={(event) => {
        event.dataTransfer.setData(DRAG_TYPE, String(member.userId));
        event.dataTransfer.effectAllowed = "move";
      }}
    >
      <span className="relative -my-1 h-11 w-11 shrink-0" aria-hidden="true">
        <AvatarCanvas size={44} team={member.team} hat={member.hat} face={member.face} suit={member.suit} initials={member.name.slice(0, 2).toLocaleUpperCase("tr")} />
      </span>
      <button
        type="button"
        disabled={!isSelf}
        onClick={onSelfClick}
        title={isSelf ? "Takım değiştirmek için tıkla ya da sürükle" : undefined}
        className="min-w-0 flex-1 text-left disabled:cursor-default"
      >
        <span className="flex items-center gap-1.5">
          {member.isHost && <Crown className="h-4 w-4 shrink-0 text-[color:var(--hs-gold)] drop-shadow-[0_0_6px_rgba(255,212,59,0.7)]" aria-label="Host" />}
          <span className="truncate text-sm font-black">{member.name}</span>
          {isSelf && <span className="rounded bg-[color:var(--hs-accent)] px-1.5 py-0.5 text-[9px] font-black text-[#0c1a06]">SEN</span>}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 whitespace-nowrap">
          <PingBadge ping={member.ping} connected={member.connected} />
          {showReady && (
            <span className={`whitespace-nowrap text-[10px] font-black uppercase tracking-wider ${member.ready ? "text-emerald-300" : "text-white/40"}`}>
              {member.isHost ? "Host" : member.ready ? "✓ Hazır" : "Bekliyor"}
            </span>
          )}
        </span>
      </button>
      {canManage && (
        <button
          type="button"
          aria-label={`${member.name} için host işlemleri`}
          onClick={(event) => {
            // Kökteki "dışarı tıklayınca kapat" işleyicisi menüyü aynı tıklamada kapatmasın
            event.stopPropagation();
            onManage(event.currentTarget);
          }}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      )}
    </li>
  );
};

const TeamColumn: React.FC<{
  team: LobbyTeam;
  members: LobbyMemberView[];
  selfId: number;
  isHost: boolean;
  locked: boolean;
  onDropMember: (userId: number, team: LobbyTeam) => void;
  onSelfClick: () => void;
  onManage: (member: LobbyMemberView, anchor: HTMLElement) => void;
  onJoin: () => void;
}> = ({ team, members, selfId, isHost, locked, onDropMember, onSelfClick, onManage, onJoin }) => {
  const meta = TEAM_META[team];
  const [over, setOver] = useState(false);
  const isTeam = team !== "spectator";
  const full = isTeam && members.length >= MAX_PER_TEAM;
  const selfHere = members.some((member) => member.userId === selfId);
  return (
    <section
      aria-label={meta.label}
      onDragOver={(event) => {
        if (locked || !event.dataTransfer.types.includes(DRAG_TYPE)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        setOver(false);
        const userId = Number(event.dataTransfer.getData(DRAG_TYPE));
        if (userId) onDropMember(userId, team);
      }}
      className={`hs-panel flex min-h-0 flex-col rounded-2xl p-3 transition ${over ? "hs-dropzone-active" : ""}`}
      style={{ boxShadow: isTeam ? `inset 0 3px 0 ${meta.color}, 0 18px 50px rgba(0,0,0,0.35)` : undefined }}
    >
      <header className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <h3 className="hs-display flex items-center gap-2 text-lg" style={{ color: isTeam ? meta.color : "#cbd5e1" }}>
          {isTeam ? <span className="h-3 w-3 rounded-full" style={{ background: meta.color, boxShadow: `0 0 12px ${meta.glow}` }} /> : <Users className="h-4 w-4" />}
          {meta.label}
        </h3>
        <span className="text-[11px] font-black text-white/45">{isTeam ? `${members.length}/${MAX_PER_TEAM}` : members.length}</span>
      </header>
      <ul className="flex min-h-[96px] flex-col gap-2">
        {members.map((member) => (
          <MemberChip
            key={member.userId}
            member={member}
            isSelf={member.userId === selfId}
            canDrag={!locked && (member.userId === selfId || isHost)}
            canManage={isHost && member.userId !== selfId}
            onSelfClick={onSelfClick}
            onManage={(anchor) => onManage(member, anchor)}
          />
        ))}
        {isTeam && members.length < MAX_PER_TEAM && (
          <li className="grid min-h-[58px] place-items-center rounded-xl border border-dashed border-white/12 text-xs font-bold text-white/30">
            Boş yer
          </li>
        )}
      </ul>
      {!selfHere && !locked && (
        <button
          type="button"
          disabled={full}
          onClick={onJoin}
          className="mt-2.5 rounded-xl border border-white/10 py-2 text-xs font-black text-white/70 transition enabled:hover:border-white/25 enabled:hover:bg-white/5 enabled:hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {full ? "Takım dolu" : isTeam ? `${meta.label} takıma geç` : "İzleyici ol"}
        </button>
      )}
    </section>
  );
};

const InvitePanel: React.FC<{
  users: Array<{ id: number; username: string }>;
  memberIds: Set<number>;
  code: string;
  onInvite: (ids: number[]) => Promise<{ ok: boolean; error?: string; invited?: string[] }>;
  onClose: () => void;
}> = ({ users, memberIds, code, onInvite, onClose }) => {
  const [query, setQuery] = useState("");
  const [sent, setSent] = useState<Set<number>>(new Set());
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    return users.filter((user) => !memberIds.has(user.id) && (!q || user.username.toLocaleLowerCase("tr").includes(q)));
  }, [users, memberIds, query]);

  const invite = async (id: number) => {
    const result = await onInvite([id]);
    if (result.ok) setSent((previous) => new Set(previous).add(id));
    else setError(result.error ?? "Davet gönderilemedi");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(code));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Kopyalanamadı; bağlantıyı elle seç: " + inviteLink(code));
    }
  };

  return (
    <div className="hs-panel absolute right-0 top-12 z-30 w-[min(360px,calc(100vw-2rem))] rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-black">Arkadaşlarını davet et</h3>
        <button type="button" onClick={onClose} aria-label="Davet panelini kapat" className="grid h-8 w-8 place-items-center rounded-lg text-white/60 hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>
      <button type="button" onClick={copy} className="hs-btn hs-btn-ghost mb-3 h-10 w-full text-xs">
        {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Link2 className="h-4 w-4" />}
        {copied ? "Bağlantı kopyalandı" : "Davet linkini kopyala"}
      </button>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ekip arkadaşını ara…"
          aria-label="Davet edilecek kişiyi ara"
          className="h-10 w-full rounded-xl border border-white/10 bg-black/30 pl-9 pr-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-[color:var(--hs-accent)]"
        />
      </label>
      <ul className="hs-scroll mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
        {filtered.length === 0 && <li className="px-2 py-3 text-center text-xs text-white/40">Davet edilecek kimse yok</li>}
        {filtered.map((user) => (
          <li key={user.id} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-white/5">
            <span className="truncate text-sm font-bold">{user.username}</span>
            <button
              type="button"
              disabled={sent.has(user.id)}
              onClick={() => void invite(user.id)}
              className="hs-btn hs-btn-ghost h-8 shrink-0 px-3 text-[11px] disabled:opacity-70"
            >
              {sent.has(user.id) ? <><Check className="h-3.5 w-3.5 text-emerald-300" /> Gönderildi</> : <><Send className="h-3.5 w-3.5" /> Davet et</>}
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-[11px] font-bold text-amber-300">{error}</p>}
      <p className="mt-3 text-[11px] text-white/40">Davet, Kafa Topu'daki gibi arkadaşının ekranına anında düşer ve 2 dakika geçerlidir.</p>
    </div>
  );
};

const LobbyScreen: React.FC<LobbyScreenProps> = ({ client, state, selfId, users, fullscreen, onToggleFullscreen, onLeave, onWardrobe }) => {
  const lobby = state.lobby!;
  const rootRef = useRef<HTMLDivElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [manage, setManage] = useState<{ member: LobbyMemberView; rect: DOMRect; confirmKick?: boolean } | null>(null);

  // Sıradaki maçın saha dokularını boşta hazırla (maç başlarken takılma olmasın)
  const fieldSize = lobby.settings.fieldSize;
  const pitchTheme = lobby.settings.theme ?? "klasik";
  useEffect(() => prewarmFieldTextures(createField(fieldSize), pitchTheme), [fieldSize, pitchTheme]);
  const [copied, setCopied] = useState(false);

  const self = lobby.members.find((member) => member.userId === selfId);
  const isHost = lobby.hostId === selfId;
  const locked = lobby.phase !== "lobby";
  const byTeam = (team: LobbyTeam) => lobby.members.filter((member) => member.team === team);
  const memberIds = useMemo(() => new Set(lobby.members.map((member) => member.userId)), [lobby.members]);

  // Giriş animasyonu
  useEffect(() => {
    const context = gsap.context(() => {
      gsap.from(".hs-lobby-in", { y: 24, opacity: 0, duration: 0.5, ease: "power3.out", stagger: 0.07 });
    }, rootRef);
    return () => context.revert();
  }, []);

  // Takım değişikliklerinde kartlar yeni yerine kayarak gider (GSAP Flip)
  const membersKey = lobby.members.map((member) => `${member.userId}:${member.team}`).join("|");
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (flipState.current) {
      Flip.from(flipState.current, { duration: 0.45, ease: "power2.inOut", absolute: false, targets: root.querySelectorAll(".hs-chip") });
    }
    flipState.current = Flip.getState(root.querySelectorAll(".hs-chip"));
  }, [membersKey]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 2600);
  };

  const run = async (action: Promise<{ ok: boolean; error?: string }>) => {
    const result = await action;
    if (!result.ok && result.error) showToast(result.error);
  };

  const moveMember = (userId: number, team: LobbyTeam) => {
    const member = lobby.members.find((candidate) => candidate.userId === userId);
    if (!member || member.team === team) return;
    void run(client.setTeam(userId, team));
  };

  const selfClick = () => {
    if (!self || locked) return;
    const red = byTeam("red").length;
    const blue = byTeam("blue").length;
    let next: LobbyTeam;
    if (self.team === "red") next = blue < MAX_PER_TEAM ? "blue" : "spectator";
    else if (self.team === "blue") next = red < MAX_PER_TEAM ? "red" : "spectator";
    else next = red <= blue && red < MAX_PER_TEAM ? "red" : blue < MAX_PER_TEAM ? "blue" : "spectator";
    if (next === self.team) {
      showToast("İki takım da dolu");
      return;
    }
    moveMember(selfId, next);
  };

  const updateSettings = (patch: Partial<LobbySettings>) => void run(client.updateSettings(patch));

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(lobby.code));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      showToast(`Davet linki: ${inviteLink(lobby.code)}`);
    }
  };

  const durationOptions = [3, 5, 10].map((value) => ({ value: value as LobbySettings["durationMin"], label: `${value} dk` }));
  const goalOptions = [3, 5, 10, 0].map((value) => ({ value: value as LobbySettings["goalLimit"], label: value === 0 ? "∞" : String(value) }));
  const modeOptions: Array<{ value: LobbySettings["gameMode"]; label: string }> = [
    { value: "classic", label: "Klasik" },
    { value: "powers", label: "⚡ Özel Güçler" },
  ];
  const sizeOptions: Array<{ value: LobbySettings["fieldSize"]; label: string }> = [
    { value: "small", label: "Küçük" },
    { value: "medium", label: "Orta" },
    { value: "large", label: "Büyük" },
  ];

  const playersInTeams = byTeam("red").length + byTeam("blue").length;
  const crowded = playersInTeams >= LOBBY.crowdedPlayers && lobby.settings.fieldSize !== "large";

  return (
    <div ref={rootRef} className="hs-pitch-bg relative flex h-full w-full flex-col overflow-hidden" onClick={() => setManage(null)}>
      <div className="hs-vignette absolute inset-0" />

      {/* Üst çubuk */}
      <header className="hs-lobby-in relative z-20 flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="hs-display text-2xl">Halı <span className="text-[color:var(--hs-accent)]">Saha</span></span>
          <button type="button" onClick={copyCode} title="Davet linkini kopyala" className="hs-panel flex items-center gap-2 rounded-xl px-3 py-1.5 transition hover:border-white/25">
            <span className="text-[10px] font-black uppercase tracking-widest text-white/50">Kod</span>
            <span className="font-mono text-lg font-black tracking-[0.25em] text-[color:var(--hs-accent)]">{lobby.code}</span>
            {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4 text-white/50" />}
          </button>
          {lobby.mode && <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-black tracking-wider">{lobby.mode}</span>}
        </div>
        <div className="relative flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
          <HsButton onClick={onWardrobe} className="h-10 px-3 text-sm" title="Kostüm dolabı">
            <Shirt className="h-4 w-4" /> <span className="hidden sm:inline">Dolap</span>
          </HsButton>
          <HsButton onClick={() => { setInviteOpen((open) => !open); setSettingsOpen(false); }} className="h-10 px-4 text-sm" aria-expanded={inviteOpen}>
            <UserPlus className="h-4 w-4" /> Davet et
          </HsButton>
          <HsButton onClick={() => { setSettingsOpen((open) => !open); setInviteOpen(false); }} className="h-10 px-3 text-sm" aria-expanded={settingsOpen} aria-label="Ses ayarları">
            🔊
          </HsButton>
          <FullscreenButton active={fullscreen} onToggle={onToggleFullscreen} />
          <HsButton variant="danger" onClick={onLeave} className="h-10 px-4 text-sm">
            <LogOut className="h-4 w-4" /> Ayrıl
          </HsButton>
          {inviteOpen && (
            <InvitePanel users={users} memberIds={memberIds} code={lobby.code} onInvite={(ids) => client.invite(ids)} onClose={() => setInviteOpen(false)} />
          )}
          {settingsOpen && (
            <div className="hs-panel absolute right-0 top-12 z-30 w-72 rounded-2xl p-4">
              <VolumeControls />
            </div>
          )}
        </div>
      </header>

      {/* Takımlar */}
      <main className="relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto px-4 py-4 sm:px-6 lg:grid-cols-[1fr_1fr_1fr_340px]">
        <div className="hs-lobby-in"><TeamColumn team="red" members={byTeam("red")} selfId={selfId} isHost={isHost} locked={locked} onDropMember={moveMember} onSelfClick={selfClick} onManage={(member, anchor) => setManage({ member, rect: anchor.getBoundingClientRect() })} onJoin={() => moveMember(selfId, "red")} /></div>
        <div className="hs-lobby-in"><TeamColumn team="spectator" members={byTeam("spectator")} selfId={selfId} isHost={isHost} locked={locked} onDropMember={moveMember} onSelfClick={selfClick} onManage={(member, anchor) => setManage({ member, rect: anchor.getBoundingClientRect() })} onJoin={() => moveMember(selfId, "spectator")} /></div>
        <div className="hs-lobby-in"><TeamColumn team="blue" members={byTeam("blue")} selfId={selfId} isHost={isHost} locked={locked} onDropMember={moveMember} onSelfClick={selfClick} onManage={(member, anchor) => setManage({ member, rect: anchor.getBoundingClientRect() })} onJoin={() => moveMember(selfId, "blue")} /></div>

        <aside className="hs-lobby-in flex min-h-[300px] flex-col gap-4 lg:row-span-2">
          <div className="hs-panel rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-black">Maç ayarları</h3>
              {!isHost && <span className="text-[10px] font-bold text-white/40">Yalnızca host değiştirir</span>}
            </div>
            <div className="space-y-3">
              <Segmented label="Mod" value={lobby.settings.gameMode} options={modeOptions} disabled={!isHost || locked} onChange={(value) => updateSettings({ gameMode: value })} />
              {lobby.settings.gameMode === "powers" && (
                <p className="-mt-1 rounded-lg bg-amber-300/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-100/90">
                  Maçta rastgele güç balonları çıkar (🚀 🧲 🦏 💣 ❄️ 👻). Balon süresi dolana kadar sahada kalır; ona ilk dokunan o gücü kazanır.
                </p>
              )}
              <Segmented label="Süre" value={lobby.settings.durationMin} options={durationOptions} disabled={!isHost || locked} onChange={(value) => updateSettings({ durationMin: value })} />
              <Segmented label="Gol limiti" value={lobby.settings.goalLimit} options={goalOptions} disabled={!isHost || locked} onChange={(value) => updateSettings({ goalLimit: value })} />
              <Segmented label="Saha" value={lobby.settings.fieldSize} options={sizeOptions} disabled={!isHost || locked} onChange={(value) => updateSettings({ fieldSize: value })} />
              {crowded && <p className="-mt-1 text-[11px] font-semibold text-white/55">{playersInTeams} oyuncu için büyük saha önerilir.</p>}
              <ThemePicker value={pitchTheme} disabled={!isHost || locked} onChange={(value) => updateSettings({ theme: value })} />
            </div>
          </div>
          <div className="hs-panel flex min-h-[220px] flex-1 flex-col rounded-2xl p-4">
            <h3 className="mb-2 text-sm font-black">Sohbet</h3>
            <LobbyChat messages={state.chat} selfId={selfId} onSend={(text) => client.chat(text)} />
          </div>
        </aside>

        <div className="hs-lobby-in lg:col-span-3">
          <p className="text-center text-xs text-white/45">
            Kendi ismine tıklayarak ya da kartını sürükleyerek takım değiştir. Takımlar 1–{MAX_PER_TEAM} kişi olabilir (fark en fazla {LOBBY.maxTeamDiff}). {isHost ? "Host olarak oyuncuları sürükleyip takımlara atayabilir, ⋮ menüsünden lobiden çıkarabilirsin." : ""}
          </p>
        </div>
      </main>

      {/* Alt çubuk: hazır / başlat */}
      <footer className="hs-lobby-in relative z-10 flex flex-col items-center gap-2 px-4 pb-5 pt-2">
        {locked ? (
          <p className="text-sm font-bold text-white/70">Maç sürüyor — izleyici olarak bağlanılıyor…</p>
        ) : isHost ? (
          <>
            <HsButton
              variant="primary"
              disabled={Boolean(lobby.startBlocker)}
              onClick={() => void run(client.start())}
              className="h-14 min-w-[260px] px-8 text-lg"
            >
              <Play className="h-5 w-5 fill-current" /> Maçı Başlat
            </HsButton>
            <p className="text-xs font-bold text-white/55">{lobby.startBlocker ?? `Hazır! ${lobby.mode} maç başlatılabilir.`}</p>
          </>
        ) : self && self.team !== "spectator" ? (
          <>
            <HsButton
              variant={self.ready ? "ghost" : "primary"}
              onClick={() => void run(client.setReady(!self.ready))}
              className={`h-14 min-w-[240px] px-8 text-lg ${self.ready ? "border-emerald-400/60 text-emerald-200" : ""}`}
            >
              {self.ready ? <><Check className="h-5 w-5" /> Hazırsın (iptal)</> : "Hazırım"}
            </HsButton>
            <p className="text-xs font-bold text-white/55">{lobby.startBlocker ?? "Herkes hazır — host'un başlatması bekleniyor."}</p>
          </>
        ) : (
          <p className="text-sm font-bold text-white/60">
            İzleyicisin. Oynamak için {playersInTeams < MAX_PER_TEAM * 2 ? "bir takıma geç" : "takımlarda yer açılmasını bekle"}.
          </p>
        )}
      </footer>

      {/* Host işlem menüsü */}
      {manage && isHost && (
        <div
          className="hs-panel fixed z-40 w-56 rounded-xl p-1.5"
          style={{ top: Math.min(manage.rect.bottom + 6, window.innerHeight - 220), left: Math.max(8, Math.min(manage.rect.right - 224, window.innerWidth - 232)) }}
          onClick={(event) => event.stopPropagation()}
          role="menu"
        >
          <p className="px-2.5 py-1.5 text-[11px] font-black text-white/50">{manage.member.name}</p>
          {(["red", "blue", "spectator"] as const).filter((team) => team !== manage.member.team).map((team) => (
            <button
              key={team}
              type="button"
              role="menuitem"
              disabled={locked}
              onClick={() => { moveMember(manage.member.userId, team); setManage(null); }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-bold hover:bg-white/10 disabled:opacity-40"
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: TEAM_META[team].color }} />
              {team === "spectator" ? "İzleyicilere al" : `${TEAM_META[team].label} takıma al`}
            </button>
          ))}
          <div className="my-1 h-px bg-white/10" />
          {manage.confirmKick ? (
            // Oyun içi onay (tarayıcı confirm penceresi yerine)
            <div className="px-1.5 pb-1 pt-0.5">
              <p className="px-1 pb-2 text-xs font-bold text-red-100/90">Lobiden atılsın mı? Tekrar davet edilene kadar katılamaz.</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => setManage({ ...manage, confirmKick: false })} className="rounded-lg bg-white/10 px-2 py-2 text-sm font-bold hover:bg-white/15">
                  Vazgeç
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={() => {
                    const target = manage.member;
                    setManage(null);
                    void run(client.kick(target.userId));
                  }}
                  className="rounded-lg bg-red-500/80 px-2 py-2 text-sm font-black text-white hover:bg-red-500"
                >
                  Evet, at
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={() => setManage({ ...manage, confirmKick: true })}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-bold text-red-300 hover:bg-red-500/15"
            >
              <X className="h-4 w-4" /> Lobiden at
            </button>
          )}
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-300/30 bg-black/85 px-4 py-2.5 text-sm font-bold text-amber-200 shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};

export default LobbyScreen;
