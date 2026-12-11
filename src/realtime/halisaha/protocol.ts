/**
 * Halı Saha ağ protokolü — sunucu ve istemcinin paylaştığı mesaj tipleri.
 *
 * Kanallar (Socket.IO "/halisaha" namespace'i):
 *  İstemci → sunucu: hs:create, hs:join, hs:leave, hs:team, hs:ready, hs:settings, hs:kick,
 *                    hs:start, hs:chat, hs:invite, hs:pause, hs:profile (kostüm),
 *                    hs:emote (maç içi ifade), hs:in (girdi), hs:pong
 *  Sunucu → istemci: hs:lobby, hs:chat, hs:matchStart, hs:s (durum, 30 Hz), hs:ev (olaylar),
 *                    hs:matchEnd, hs:ping, hs:kicked, hs:replaced, hs:notice
 */
import type { FieldSize, GameMode, PitchThemeId, PowerId } from "./config.js";
import type { HaliSahaProfile } from "./cosmetics.js";
import type { PhysicsEvent, Team } from "./physics.js";

export type { FieldSize, GameMode, PitchThemeId, PowerId } from "./config.js";
export type { FaceId, HaliSahaProfile, HatId, SuitId } from "./cosmetics.js";
export type { Team } from "./physics.js";

export type LobbyTeam = Team | "spectator";
export type LobbyPhase = "lobby" | "match";

export interface LobbySettings {
  durationMin: 3 | 5 | 10;
  goalLimit: 0 | 3 | 5 | 10; // 0 = sınırsız
  fieldSize: FieldSize;
  /** Klasik ya da Özel Güçler. */
  gameMode: GameMode;
  theme: PitchThemeId;
}

export interface LobbyMemberView extends HaliSahaProfile {
  userId: number;
  name: string;
  team: LobbyTeam;
  ready: boolean;
  connected: boolean;
  ping: number | null;
  isHost: boolean;
}

export interface ChatMessage {
  id: number;
  at: number;
  userId: number | null; // null = sistem mesajı
  name: string;
  text: string;
  team?: LobbyTeam;
}

export interface LobbyView {
  code: string;
  hostId: number;
  phase: LobbyPhase;
  settings: LobbySettings;
  members: LobbyMemberView[];
  /** "3v2" gibi; takımlar geçersizse null. */
  mode: string | null;
  /** Maç başlatılamıyorsa nedeni (host'a gösterilir). */
  startBlocker: string | null;
}

export interface RosterEntry extends HaliSahaProfile {
  id: number;
  name: string;
  team: Team;
}

export interface MatchStartPayload {
  matchId: string;
  fieldSize: FieldSize;
  settings: LobbySettings;
  roster: RosterEntry[];
  tick: number;
}

export type MatchPhase = "countdown" | "kickoff" | "play" | "goal" | "paused" | "ended";

/**
 * Oyuncu satırı: [id, x, y, vx, vy, bayraklar, sunucunun işlediği son girdi no, aktif güç ("" = yok), gücün kalan tick'i]
 * Bayraklar: 1 = şut tuşu basılı, 2 = donmuş.
 */
export type SnapshotPlayer = [number, number, number, number, number, number, number, PowerId | "", number];

export const PLAYER_FLAG = { kicking: 1, frozen: 2 } as const;

/** Güç balonu: [id, x, y, güç, sönmesine kalan tick] */
export type SnapshotBubble = [number, number, number, PowerId, number];

/** Sıkıştırılmış durum anlık görüntüsü (saniyede 30). */
export interface Snapshot {
  m: string; // maç kimliği
  k: number; // sunucu tick'i
  ph: MatchPhase;
  kt: Team | null; // başlama vuruşunu yapacak takım (kickoff evresinde)
  b: [number, number, number, number]; // top x, y, vx, vy
  p: SnapshotPlayer[];
  sc: [number, number]; // kırmızı, mavi
  cl: number; // oynanan süre (tick)
  ot: number; // uzatma süresi (tick); 0 = uzatma yok
  ov: boolean; // altın gol uzatması sürüyor mu
  pt: number; // evrenin kalan tick'i (geri sayım, gol kutlaması, devam geri sayımı)
  pp: Exclude<MatchPhase, "paused"> | null; // duraklatıldıysa duraklatılan evre
  pu: SnapshotBubble[]; // sahadaki güç balonları (Özel Güçler modu)
}

export type MatchEvent =
  | PhysicsEvent
  | {
      type: "goal";
      team: Team;
      scorerId: number | null;
      assistId: number | null;
      ownGoal: boolean;
      x: number;
      y: number;
      score: [number, number];
    }
  | { type: "whistle"; kind: "start" | "kickoff" | "end" }
  | { type: "overtime" }
  | { type: "paused"; by: string }
  | { type: "resuming" }
  | { type: "resumed" }
  | { type: "countdown"; seconds: number }
  | { type: "bubble"; id: number; x: number; y: number; power: PowerId }
  | { type: "bubbleGone"; id: number; x: number; y: number }
  | { type: "power"; playerId: number; power: PowerId; x: number; y: number; frozenIds: number[] }
  | { type: "powerEnd"; playerId: number; power: PowerId }
  | { type: "emote"; playerId: number; emote: number };

export interface TimedMatchEvent {
  k: number; // olayın gerçekleştiği tick
  e: MatchEvent;
}

export interface PlayerMatchStats {
  id: number;
  name: string;
  team: Team;
  goals: number;
  assists: number;
  ownGoals: number;
  shots: number;
  touches: number;
  powerUps: number;
}

export interface MatchResult {
  matchId: string;
  score: [number, number];
  winner: Team | null;
  reason: "time" | "goalLimit" | "goldenGoal" | "forfeit" | "overtimeLimit";
  durationTicks: number;
  overtimeTicks: number;
  possession: { red: number; blue: number }; // yüzde
  shots: { red: number; blue: number };
  players: PlayerMatchStats[];
  mvpId: number | null;
  goals: Array<{ team: Team; scorerId: number | null; assistId: number | null; ownGoal: boolean; clockTicks: number }>;
}

/** İstemci girdisi: [sıra no, mx, my, şut (0/1)] */
export type InputPacket = [number, number, number, number];

export interface HaliSahaInviteView {
  id: number;
  code: string;
  fromUserId: number;
  fromName: string;
  createdAt: string;
  expiresAt: string;
  memberCount: number;
  mode: string | null;
}

export type Ack<T extends object = object> = (result: ({ ok: true } & T) | { ok: false; error: string }) => void;
