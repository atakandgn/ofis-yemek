/**
 * Halı Saha ses motoru (Howler.js).
 *
 * - Sesler `synth.ts` ile kodda üretilir (dosya yok), Howler ile çalınır.
 * - Müzik ve efekt sesi ayrı ayrı ayarlanır ve localStorage'da saklanır.
 * - Tribün uğultusu döngüde çalar; top kaleye yaklaştıkça yükselir (setExcitement).
 * - Uygulama boyunca tek örnek (`getHaliSahaAudio`): sesler bir kez üretilir.
 */
import { Howl, Howler } from "howler";
import { audioBufferToWav, renderSound, type SoundId } from "./synth";

const STORAGE_KEY = "halisaha:audio";
const MUSIC_IDS: ReadonlySet<SoundId> = new Set(["menuMusic"]);
/** Önce bunlar üretilir (oyun hissi için kritik), müzik ve uzun sesler sonra. */
const PRIORITY: SoundId[] = ["click", "hover", "kick", "kickHard", "touch", "bump", "wall", "post", "net", "whistleShort", "beep", "beepGo", "chat"];
const LATER: SoundId[] = ["pop", "bubble", "powerUp", "powerDown", "freeze", "whistleLong", "whistleEnd", "crowdLoop", "cheer", "ooh", "fanfare", "menuMusic"];

const BASE_VOLUME: Partial<Record<SoundId, number>> = {
  kick: 0.75,
  kickHard: 0.95,
  touch: 0.45,
  bump: 0.6,
  post: 0.7,
  wall: 0.45,
  net: 0.7,
  whistleShort: 0.55,
  whistleLong: 0.55,
  whistleEnd: 0.6,
  cheer: 0.9,
  ooh: 0.6,
  crowdLoop: 0.32,
  beep: 0.45,
  beepGo: 0.5,
  click: 0.4,
  hover: 0.25,
  chat: 0.35,
  fanfare: 0.6,
  menuMusic: 0.5,
  bubble: 0.5,
  powerUp: 0.7,
  powerDown: 0.5,
  freeze: 0.7,
  pop: 0.55,
};

export interface AudioSettings {
  music: number;
  sfx: number;
}

function loadSettings(): AudioSettings {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<AudioSettings> | null;
    const clamp = (value: unknown, fallback: number) =>
      typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
    return { music: clamp(parsed?.music, 0.55), sfx: clamp(parsed?.sfx, 0.8) };
  } catch {
    return { music: 0.55, sfx: 0.8 };
  }
}

export class HaliSahaAudio {
  private howls = new Map<SoundId, Howl>();
  private loading: Promise<void> | null = null;
  private settings: AudioSettings = loadSettings();
  private musicId: number | null = null;
  private ambienceId: number | null = null;
  private wantMusic = false;
  private wantAmbience = false;
  private excitement = 0;
  private listeners = new Set<(settings: AudioSettings) => void>();
  private lastPlayedAt = new Map<SoundId, number>();

  get current(): AudioSettings {
    return this.settings;
  }

  onChange(listener: (settings: AudioSettings) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Bütün sesleri (bir kez) üretir. Kritik efektler önce hazır olur. */
  load(): Promise<void> {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      for (const id of [...PRIORITY, ...LATER]) {
        try {
          const buffer = await renderSound(id);
          const url = URL.createObjectURL(audioBufferToWav(buffer));
          const loop = id === "crowdLoop" || id === "menuMusic";
          this.howls.set(id, new Howl({ src: [url], format: ["wav"], loop, volume: this.volumeFor(id), preload: true }));
          if (id === "menuMusic" && this.wantMusic) this.startMusic();
          if (id === "crowdLoop" && this.wantAmbience) this.startAmbience();
        } catch (error) {
          console.warn(`Halı Saha sesi üretilemedi: ${id}`, error);
        }
        // Ana iş parçacığını tıkamamak için üretimler arasında nefes al.
        await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
    })();
    return this.loading;
  }

  private volumeFor(id: SoundId): number {
    const base = BASE_VOLUME[id] ?? 0.6;
    return base * (MUSIC_IDS.has(id) ? this.settings.music : this.settings.sfx);
  }

  /** Efekt çal. `pan` -1 (sol) … 1 (sağ), `rate` perde/hız çeşitlemesi. */
  play(id: SoundId, options: { volume?: number; rate?: number; pan?: number; throttleMs?: number } = {}): void {
    const howl = this.howls.get(id);
    if (!howl || this.settings.sfx <= 0) return;
    const now = performance.now();
    if (options.throttleMs && now - (this.lastPlayedAt.get(id) ?? 0) < options.throttleMs) return;
    this.lastPlayedAt.set(id, now);
    const soundId = howl.play();
    howl.volume(Math.min(1, this.volumeFor(id) * (options.volume ?? 1)), soundId);
    if (options.rate) howl.rate(options.rate, soundId);
    if (options.pan !== undefined) howl.stereo(Math.max(-1, Math.min(1, options.pan)), soundId);
  }

  startMusic(): void {
    this.wantMusic = true;
    const howl = this.howls.get("menuMusic");
    if (!howl || (this.musicId !== null && howl.playing(this.musicId))) return;
    this.musicId = howl.play();
    howl.fade(0, this.volumeFor("menuMusic"), 1200, this.musicId);
  }

  stopMusic(): void {
    this.wantMusic = false;
    const howl = this.howls.get("menuMusic");
    if (!howl || this.musicId === null) return;
    const id = this.musicId;
    this.musicId = null;
    howl.fade(howl.volume(id) as number, 0, 700, id);
    window.setTimeout(() => howl.stop(id), 720);
  }

  startAmbience(): void {
    this.wantAmbience = true;
    const howl = this.howls.get("crowdLoop");
    if (!howl || (this.ambienceId !== null && howl.playing(this.ambienceId))) return;
    this.ambienceId = howl.play();
    howl.fade(0, this.ambienceVolume(), 1500, this.ambienceId);
  }

  stopAmbience(): void {
    this.wantAmbience = false;
    const howl = this.howls.get("crowdLoop");
    if (!howl || this.ambienceId === null) return;
    const id = this.ambienceId;
    this.ambienceId = null;
    howl.fade(howl.volume(id) as number, 0, 900, id);
    window.setTimeout(() => howl.stop(id), 920);
  }

  private ambienceVolume(): number {
    return this.volumeFor("crowdLoop") * (0.75 + this.excitement * 0.9);
  }

  /** 0..1 — top kaleye yaklaştıkça tribün coşar. */
  setExcitement(value: number): void {
    const next = Math.max(0, Math.min(1, value));
    if (Math.abs(next - this.excitement) < 0.03) return;
    this.excitement = next;
    const howl = this.howls.get("crowdLoop");
    if (howl && this.ambienceId !== null) howl.volume(this.ambienceVolume(), this.ambienceId);
  }

  setVolumes(patch: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...patch };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      /* depolama kapalı olabilir */
    }
    const music = this.howls.get("menuMusic");
    if (music && this.musicId !== null) music.volume(this.volumeFor("menuMusic"), this.musicId);
    const ambience = this.howls.get("crowdLoop");
    if (ambience && this.ambienceId !== null) ambience.volume(this.ambienceVolume(), this.ambienceId);
    this.listeners.forEach((listener) => listener(this.settings));
  }

  /** Bazı tarayıcılar ses bağlamını ilk kullanıcı etkileşimine kadar askıda tutar. */
  unlock(): void {
    const ctx = Howler.ctx as AudioContext | undefined;
    if (ctx && ctx.state === "suspended") void ctx.resume();
  }

  stopAll(): void {
    this.stopMusic();
    this.stopAmbience();
  }
}

let instance: HaliSahaAudio | null = null;

export function getHaliSahaAudio(): HaliSahaAudio {
  instance ??= new HaliSahaAudio();
  return instance;
}
