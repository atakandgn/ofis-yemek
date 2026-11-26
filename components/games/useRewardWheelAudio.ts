import { useCallback, useEffect, useRef, useState } from "react";

export type WheelVolumeLevel = "low" | "medium" | "high";

export const WHEEL_VOLUME_STORAGE_KEY = "ete-wheel-volume";
export const GAME_SOUND_STORAGE_KEY = "ete-game-sound-enabled";
export const WHEEL_VOLUME_MULTIPLIERS: Record<WheelVolumeLevel, number> = {
  low: 0.58,
  medium: 1,
  high: 2.8,
};

const VOLUME_LEVELS: WheelVolumeLevel[] = ["low", "medium", "high"];

function savedVolumeLevel(): WheelVolumeLevel {
  try {
    const saved = window.localStorage.getItem(WHEEL_VOLUME_STORAGE_KEY);
    return VOLUME_LEVELS.includes(saved as WheelVolumeLevel)
      ? (saved as WheelVolumeLevel)
      : "medium";
  } catch {
    return "medium";
  }
}

function savedSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(GAME_SOUND_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

export function useRewardWheelAudio() {
  const [volumeLevel, setVolumeLevelState] =
    useState<WheelVolumeLevel>(savedVolumeLevel);
  const [soundEnabled] = useState(savedSoundEnabled);
  const contextRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef<Set<AudioScheduledSourceNode>>(new Set());
  const timersRef = useRef<Set<number>>(new Set());
  const readyMusicRef = useRef<number | null>(null);
  const inactiveMusicRef = useRef<number | null>(null);
  const volumeRef = useRef(volumeLevel);
  volumeRef.current = volumeLevel;

  const getContext = useCallback(() => {
    if (!soundEnabled) return null;
    const AudioContextClass =
      window.AudioContext ??
      (window as typeof window & {
        webkitAudioContext?: typeof AudioContext;
      }).webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      const context =
        contextRef.current && contextRef.current.state !== "closed"
          ? contextRef.current
          : new AudioContextClass();
      contextRef.current = context;
      if (context.state === "suspended") void context.resume().catch(() => undefined);
      return context;
    } catch {
      return null;
    }
  }, [soundEnabled]);

  const scheduleTone = useCallback(
    (input: {
      frequency: number;
      endFrequency?: number;
      delay?: number;
      duration: number;
      volume: number;
      type?: OscillatorType;
    }) => {
      const context = getContext();
      if (!context) return;
      const start = context.currentTime + (input.delay ?? 0);
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = input.type ?? "sine";
      oscillator.frequency.setValueAtTime(input.frequency, start);
      if (input.endFrequency) {
        oscillator.frequency.exponentialRampToValueAtTime(
          Math.max(1, input.endFrequency),
          start + input.duration,
        );
      }
      const scaledVolume = Math.min(
        0.3,
        input.volume * WHEEL_VOLUME_MULTIPLIERS[volumeRef.current],
      );
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(scaledVolume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        start + input.duration,
      );
      oscillator.connect(gain);
      gain.connect(context.destination);
      sourcesRef.current.add(oscillator);
      oscillator.onended = () => {
        sourcesRef.current.delete(oscillator);
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(start);
      oscillator.stop(start + input.duration + 0.02);
    },
    [getContext],
  );

  const stopReadyMusic = useCallback(() => {
    if (readyMusicRef.current !== null) {
      window.clearInterval(readyMusicRef.current);
      readyMusicRef.current = null;
    }
  }, []);

  const stopInactiveMusic = useCallback(() => {
    if (inactiveMusicRef.current !== null) {
      window.clearInterval(inactiveMusicRef.current);
      inactiveMusicRef.current = null;
    }
  }, []);

  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
  }, []);

  const stopSources = useCallback(() => {
    sourcesRef.current.forEach((source) => {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // It may already have stopped naturally.
      }
      source.disconnect();
    });
    sourcesRef.current.clear();
  }, []);

  const startReadyMusic = useCallback(() => {
    if (!soundEnabled || readyMusicRef.current !== null) return;
    stopInactiveMusic();
    const playArcadeLoop = () => {
      const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 783.99];
      melody.forEach((frequency, index) => {
        scheduleTone({
          frequency,
          delay: index * 0.22,
          duration: 0.16,
          volume: index % 4 === 0 ? 0.052 : 0.038,
          type: index % 2 === 0 ? "square" : "triangle",
        });
      });
      [130.81, 164.81, 146.83, 196].forEach((frequency, index) => {
        scheduleTone({
          frequency,
          delay: index * 0.44,
          duration: 0.3,
          volume: 0.045,
          type: "sine",
        });
      });
    };
    playArcadeLoop();
    readyMusicRef.current = window.setInterval(playArcadeLoop, 2050);
  }, [scheduleTone, soundEnabled, stopInactiveMusic]);

  const startInactiveMusic = useCallback(() => {
    if (!soundEnabled || inactiveMusicRef.current !== null) return;
    stopReadyMusic();

    const playSadLoop = () => {
      const melody = [293.66, 261.63, 220, 196, 174.61, 196];
      melody.forEach((frequency, index) => {
        scheduleTone({
          frequency,
          endFrequency: frequency * 0.985,
          delay: index * 0.68,
          duration: 0.82,
          volume: 0.055,
          type: "triangle",
        });
      });
      [110, 130.81, 98].forEach((frequency, index) => {
        scheduleTone({
          frequency,
          delay: index * 1.36,
          duration: 1.5,
          volume: 0.038,
          type: "sine",
        });
      });
      scheduleTone({
        frequency: 880,
        endFrequency: 520,
        delay: 3.55,
        duration: 0.9,
        volume: 0.018,
        type: "sine",
      });
    };

    playSadLoop();
    inactiveMusicRef.current = window.setInterval(playSadLoop, 4800);
  }, [scheduleTone, soundEnabled, stopReadyMusic]);

  const playTick = useCallback(
    (progress: number) => {
      const frequency = 620 + progress * 360;
      scheduleTone({
        frequency,
        endFrequency: frequency * 0.72,
        duration: 0.055,
        volume: 0.055,
        type: "square",
      });
      scheduleTone({
        frequency: frequency * 1.6,
        duration: 0.026,
        volume: 0.026,
        type: "triangle",
      });
    },
    [scheduleTone],
  );

  const startSpinMusic = useCallback(
    (durationMs: number) => {
      stopReadyMusic();
      stopInactiveMusic();
      clearScheduledTimers();
      stopSources();
      scheduleTone({ frequency: 120, endFrequency: 760, duration: 0.55, volume: 0.07, type: "sawtooth" });
      scheduleTone({ frequency: 65, endFrequency: 105, duration: 0.7, volume: 0.085, type: "sine" });

      const scale = [220, 246.94, 293.66, 329.63, 392, 440];
      let delayMs = 0;
      let index = 0;
      while (delayMs < durationMs - 280) {
        const progress = delayMs / durationMs;
        const beatDelay = progress < 0.72
          ? 220 - 130 * (progress / 0.72)
          : 90 + 210 * ((progress - 0.72) / 0.28);
        const currentDelay = delayMs;
        const currentIndex = index;
        const timer = window.setTimeout(() => {
          timersRef.current.delete(timer);
          scheduleTone({ frequency: 76 + progress * 62, endFrequency: 52, duration: 0.13, volume: 0.062, type: "square" });
          scheduleTone({ frequency: scale[currentIndex % scale.length] * (1 + progress * 0.45), delay: 0.035, duration: 0.11, volume: 0.045, type: "triangle" });
          if (currentIndex % 4 === 0) {
            scheduleTone({ frequency: 1250 + progress * 900, endFrequency: 620, duration: 0.09, volume: 0.026, type: "sawtooth" });
          }
        }, currentDelay);
        timersRef.current.add(timer);
        delayMs += beatDelay;
        index += 1;
      }
      scheduleTone({ frequency: 180, endFrequency: 1450, delay: durationMs / 2000, duration: 0.55, volume: 0.07, type: "sawtooth" });
    },
    [clearScheduledTimers, scheduleTone, stopInactiveMusic, stopReadyMusic, stopSources],
  );

  const playWin = useCallback(() => {
    clearScheduledTimers();
    stopSources();
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      scheduleTone({ frequency, delay: index * 0.11, duration: 0.3, volume: 0.075, type: "triangle" });
      scheduleTone({ frequency: frequency * 2, delay: index * 0.11, duration: 0.12, volume: 0.025, type: "sine" });
    });
    [261.63, 329.63, 392].forEach((frequency) => {
      scheduleTone({ frequency, delay: 0.48, duration: 0.72, volume: 0.055, type: "sine" });
    });
    [1318.51, 1567.98, 2093].forEach((frequency, index) => {
      scheduleTone({ frequency, delay: 0.24 + index * 0.09, duration: 0.16, volume: 0.04, type: "square" });
    });
  }, [clearScheduledTimers, scheduleTone, stopSources]);

  const playLoss = useCallback(() => {
    clearScheduledTimers();
    stopSources();
    [293.66, 246.94, 196, 146.83].forEach((frequency, index) => {
      scheduleTone({
        frequency,
        endFrequency: frequency * 0.72,
        delay: index * 0.42,
        duration: 0.7,
        volume: 0.085,
        type: "sawtooth",
      });
      scheduleTone({
        frequency: frequency / 2,
        delay: index * 0.42,
        duration: 0.72,
        volume: 0.055,
        type: "sine",
      });
    });
    scheduleTone({ frequency: 72, endFrequency: 42, delay: 1.62, duration: 0.9, volume: 0.12, type: "sine" });
  }, [clearScheduledTimers, scheduleTone, stopSources]);

  const setVolumeLevel = useCallback((level: WheelVolumeLevel) => {
    setVolumeLevelState(level);
    volumeRef.current = level;
    try {
      window.localStorage.setItem(WHEEL_VOLUME_STORAGE_KEY, level);
    } catch {
      // The selected level remains active for this session.
    }
  }, []);

  const stopAll = useCallback(() => {
    stopReadyMusic();
    stopInactiveMusic();
    clearScheduledTimers();
    stopSources();
  }, [clearScheduledTimers, stopInactiveMusic, stopReadyMusic, stopSources]);

  useEffect(() => () => {
    stopAll();
    const context = contextRef.current;
    contextRef.current = null;
    if (context?.state !== "closed") void context?.close().catch(() => undefined);
  }, [stopAll]);

  return {
    soundEnabled,
    volumeLevel,
    setVolumeLevel,
    startReadyMusic,
    stopReadyMusic,
    startInactiveMusic,
    stopInactiveMusic,
    startSpinMusic,
    playTick,
    playWin,
    playLoss,
    stopAll,
  };
}
