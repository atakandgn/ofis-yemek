import type { MiniGameId } from "./gameTypes";

export interface ArcadeMusicStep {
  frequency: number | null;
  beats: number;
  bassFrequency?: number;
}

export interface ArcadeMusicTheme {
  bpm: number;
  oscillator: OscillatorType;
  volume: number;
  steps: readonly ArcadeMusicStep[];
}

const HUNGER_THEME = [
  { frequency: 329.63, bassFrequency: 82.41, beats: 0.5 },
  { frequency: 392, beats: 0.5 },
  { frequency: 440, bassFrequency: 98, beats: 0.5 },
  { frequency: 493.88, beats: 0.5 },
  { frequency: 440, bassFrequency: 110, beats: 0.5 },
  { frequency: 392, beats: 0.5 },
  { frequency: 329.63, bassFrequency: 82.41, beats: 0.5 },
  { frequency: 293.66, beats: 0.5 },
  { frequency: 329.63, bassFrequency: 73.42, beats: 0.5 },
  { frequency: 392, beats: 0.5 },
  { frequency: 493.88, bassFrequency: 98, beats: 0.5 },
  { frequency: 440, beats: 0.5 },
  { frequency: 392, bassFrequency: 110, beats: 0.5 },
  { frequency: 329.63, beats: 0.5 },
  { frequency: 293.66, bassFrequency: 73.42, beats: 0.5 },
  { frequency: null, beats: 0.5 },
] as const;

const MEMORY_THEME = [
  { frequency: 523.25, bassFrequency: 130.81, beats: 1 },
  { frequency: 659.25, beats: 1 },
  { frequency: 783.99, bassFrequency: 164.81, beats: 1 },
  { frequency: 659.25, beats: 1 },
  { frequency: 587.33, bassFrequency: 146.83, beats: 1 },
  { frequency: 698.46, beats: 1 },
  { frequency: 880, bassFrequency: 174.61, beats: 1 },
  { frequency: 698.46, beats: 1 },
  { frequency: 523.25, bassFrequency: 130.81, beats: 1 },
  { frequency: 659.25, beats: 0.5 },
  { frequency: 698.46, beats: 0.5 },
  { frequency: 783.99, bassFrequency: 196, beats: 1 },
  { frequency: 698.46, beats: 1 },
  { frequency: 659.25, bassFrequency: 164.81, beats: 1 },
  { frequency: 587.33, beats: 1 },
  { frequency: null, beats: 1 },
] as const;

const TOWER_THEME = [
  { frequency: 220, bassFrequency: 110, beats: 0.75 },
  { frequency: 261.63, beats: 0.75 },
  { frequency: 329.63, bassFrequency: 130.81, beats: 0.75 },
  { frequency: 392, beats: 0.75 },
  { frequency: 493.88, bassFrequency: 164.81, beats: 0.75 },
  { frequency: 392, beats: 0.75 },
  { frequency: 329.63, bassFrequency: 146.83, beats: 0.75 },
  { frequency: 293.66, beats: 0.75 },
  { frequency: 246.94, bassFrequency: 123.47, beats: 0.75 },
  { frequency: 293.66, beats: 0.75 },
  { frequency: 369.99, bassFrequency: 146.83, beats: 0.75 },
  { frequency: 440, beats: 0.75 },
  { frequency: 554.37, bassFrequency: 185, beats: 0.75 },
  { frequency: 440, beats: 0.75 },
  { frequency: 369.99, bassFrequency: 123.47, beats: 0.75 },
  { frequency: null, beats: 0.75 },
] as const;

export const ARCADE_MUSIC_THEMES: Record<MiniGameId, ArcadeMusicTheme> = {
  hunger: {
    bpm: 156,
    oscillator: "square",
    volume: 0.028,
    steps: HUNGER_THEME,
  },
  memory: {
    bpm: 108,
    oscillator: "triangle",
    volume: 0.032,
    steps: MEMORY_THEME,
  },
  tower: {
    bpm: 132,
    oscillator: "square",
    volume: 0.024,
    steps: TOWER_THEME,
  },
};
