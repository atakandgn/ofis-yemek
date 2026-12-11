/**
 * Giriş yöneticisi: klavye (WASD / ok tuşları + Space / X) ve gamepad (sol analog çubuk, d-pad,
 * A/X/RT ile şut). Her oyuncu kendi bilgisayarında olduğu için herkes aynı tuşları kullanır.
 *
 * Sohbet kutusu gibi bir metin alanı odaktayken hareket girdisi üretilmez (karakter yürümez).
 */
import type { PlayerInput } from "../../../../src/realtime/halisaha/physics";

const MOVE_KEYS: Record<string, "up" | "down" | "left" | "right"> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};
const KICK_KEYS = new Set(["Space", "KeyX"]);
const STICK_DEADZONE = 0.18;

function isTyping(): boolean {
  const element = document.activeElement as HTMLElement | null;
  if (!element) return false;
  return element.tagName === "INPUT" || element.tagName === "TEXTAREA" || element.isContentEditable;
}

export class InputManager {
  private pressed = new Set<string>();
  private enabled = true;
  private gamepadStartWasDown = false;
  /** Gamepad "Start" tuşuna basılınca (Esc menüsü için). */
  onGamepadMenu: (() => void) | null = null;

  constructor(private readonly target: Window = window) {
    target.addEventListener("keydown", this.handleKeyDown);
    target.addEventListener("keyup", this.handleKeyUp);
    target.addEventListener("blur", this.clear);
    document.addEventListener("visibilitychange", this.clear);
  }

  dispose(): void {
    this.target.removeEventListener("keydown", this.handleKeyDown);
    this.target.removeEventListener("keyup", this.handleKeyUp);
    this.target.removeEventListener("blur", this.clear);
    document.removeEventListener("visibilitychange", this.clear);
  }

  /** Esc menüsü vb. açıkken hareketi kapatmak için. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.pressed.clear();
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (isTyping() || !this.enabled) return;
    if (MOVE_KEYS[event.code] || KICK_KEYS.has(event.code)) {
      event.preventDefault(); // sayfa kaymasın / odaktaki düğme tetiklenmesin
      this.pressed.add(event.code);
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  private clear = (): void => {
    this.pressed.clear();
  };

  private readGamepad(): { mx: number; my: number; kick: boolean } | null {
    const pads = typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      let mx = pad.axes[0] ?? 0;
      let my = pad.axes[1] ?? 0;
      const magnitude = Math.hypot(mx, my);
      if (magnitude < STICK_DEADZONE) {
        mx = 0;
        my = 0;
      } else {
        // Ölü bölgeyi yeniden ölçekle: çubuk hafif itilince yavaş, sonuna kadar itilince tam hız.
        const scaled = Math.min(1, (magnitude - STICK_DEADZONE) / (1 - STICK_DEADZONE));
        mx = (mx / magnitude) * scaled;
        my = (my / magnitude) * scaled;
      }
      const button = (index: number) => Boolean(pad.buttons[index]?.pressed);
      if (button(12)) my = -1;
      if (button(13)) my = 1;
      if (button(14)) mx = -1;
      if (button(15)) mx = 1;
      const kick = button(0) || button(2) || button(7) || button(5);
      const start = button(9);
      if (start && !this.gamepadStartWasDown) this.onGamepadMenu?.();
      this.gamepadStartWasDown = start;
      return { mx, my, kick };
    }
    return null;
  }

  get kickHeld(): boolean {
    return this.lastSample.kick;
  }

  private lastSample: PlayerInput = { mx: 0, my: 0, kick: false };

  /** O anki birleşik girdi (klavye + gamepad). */
  sample(): PlayerInput {
    const typing = isTyping();
    if (!this.enabled || typing) {
      this.lastSample = { mx: 0, my: 0, kick: false };
      return this.lastSample;
    }
    const has = (direction: "up" | "down" | "left" | "right") =>
      [...this.pressed].some((code) => MOVE_KEYS[code] === direction);
    let mx = (has("right") ? 1 : 0) - (has("left") ? 1 : 0);
    let my = (has("down") ? 1 : 0) - (has("up") ? 1 : 0);
    let kick = [...this.pressed].some((code) => KICK_KEYS.has(code));

    const pad = this.readGamepad();
    if (pad) {
      if (mx === 0 && my === 0) {
        mx = pad.mx;
        my = pad.my;
      }
      kick = kick || pad.kick;
    }
    const length = Math.hypot(mx, my);
    if (length > 1) {
      mx /= length;
      my /= length;
    }
    this.lastSample = { mx, my, kick };
    return this.lastSample;
  }
}
