import { useCallback, useEffect, useRef, useState } from "react";
import type { MiniGameId } from "./gameTypes";
import { ARCADE_MUSIC_THEMES } from "./arcadeMusic";

export interface GameImpact {
  id: number;
  blocked: boolean;
}

const MUSIC_LOOKAHEAD_SECONDS = 0.2;
const MUSIC_SCHEDULER_INTERVAL_MS = 50;

export function useGameFeedback(
  soundEnabled: boolean,
  gameId: MiniGameId,
  musicActive: boolean,
) {
  const [impact, setImpact] = useState<GameImpact | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const musicActiveRef = useRef(musicActive);
  const musicTimerRef = useRef<number | null>(null);
  const musicGainRef = useRef<GainNode | null>(null);
  const nextNoteTimeRef = useRef(0);
  const noteIndexRef = useRef(0);
  const musicStartingRef = useRef(false);
  const musicGenerationRef = useRef(0);
  const musicOscillatorsRef = useRef<Set<OscillatorNode>>(new Set());
  const effectOscillatorsRef = useRef<Set<OscillatorNode>>(new Set());
  const impactIdRef = useRef(0);
  const impactTimeoutRef = useRef<number | null>(null);

  soundEnabledRef.current = soundEnabled;
  musicActiveRef.current = musicActive;

  const getAudioContext = useCallback(() => {
    const AudioContextConstructor =
      window.AudioContext ??
      (window as typeof window & {
        webkitAudioContext?: typeof AudioContext;
      }).webkitAudioContext;
    if (!AudioContextConstructor) return null;

    try {
      const currentContext = audioContextRef.current;
      const context =
        currentContext && currentContext.state !== "closed"
          ? currentContext
          : new AudioContextConstructor();
      audioContextRef.current = context;
      if (context.state === "suspended") {
        void context.resume().catch(() => undefined);
      }
      return context;
    } catch {
      return null;
    }
  }, []);

  const stopOscillators = useCallback((oscillators: Set<OscillatorNode>) => {
    oscillators.forEach((oscillator) => {
      oscillator.onended = null;
      try {
        oscillator.stop();
      } catch {
        // The oscillator may already have stopped naturally.
      }
      oscillator.disconnect();
    });
    oscillators.clear();
  }, []);

  const stopMusic = useCallback(() => {
    musicGenerationRef.current += 1;
    musicStartingRef.current = false;
    if (musicTimerRef.current !== null) {
      window.clearInterval(musicTimerRef.current);
      musicTimerRef.current = null;
    }
    stopOscillators(musicOscillatorsRef.current);
    musicGainRef.current?.disconnect();
    musicGainRef.current = null;
    noteIndexRef.current = 0;
    nextNoteTimeRef.current = 0;
  }, [stopOscillators]);

  const scheduleOscillator = useCallback(
    (
      context: AudioContext,
      destination: AudioNode,
      frequency: number,
      type: OscillatorType,
      startTime: number,
      duration: number,
      volume: number,
      collection: Set<OscillatorNode>,
    ) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, startTime);
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        startTime + Math.max(0.04, duration * 0.82),
      );
      oscillator.connect(gain);
      gain.connect(destination);
      collection.add(oscillator);
      oscillator.onended = () => {
        collection.delete(oscillator);
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(startTime);
      oscillator.stop(startTime + duration);
    },
    [],
  );

  const startMusic = useCallback(async () => {
    if (
      !soundEnabledRef.current ||
      !musicActiveRef.current ||
      musicTimerRef.current !== null ||
      musicStartingRef.current
    ) {
      return;
    }

    const context = getAudioContext();
    if (!context) return;
    const generation = musicGenerationRef.current;
    musicStartingRef.current = true;
    try {
      if (context.state === "suspended") await context.resume();
      if (
        generation !== musicGenerationRef.current ||
        context.state !== "running" ||
        !soundEnabledRef.current ||
        !musicActiveRef.current ||
        musicTimerRef.current !== null
      ) {
        return;
      }

      const theme = ARCADE_MUSIC_THEMES[gameId];
      const secondsPerBeat = 60 / theme.bpm;
      const masterGain = context.createGain();
      masterGain.gain.setValueAtTime(theme.volume, context.currentTime);
      masterGain.connect(context.destination);
      musicGainRef.current = masterGain;
      noteIndexRef.current = 0;
      nextNoteTimeRef.current = context.currentTime + 0.03;

      const scheduleNotes = () => {
        if (!soundEnabledRef.current || !musicActiveRef.current) {
          stopMusic();
          return;
        }
        while (
          nextNoteTimeRef.current <
          context.currentTime + MUSIC_LOOKAHEAD_SECONDS
        ) {
          const step = theme.steps[noteIndexRef.current];
          const duration = secondsPerBeat * step.beats;
          if (step.frequency !== null) {
            scheduleOscillator(
              context,
              masterGain,
              step.frequency,
              theme.oscillator,
              nextNoteTimeRef.current,
              duration,
              0.72,
              musicOscillatorsRef.current,
            );
          }
          if (step.bassFrequency) {
            scheduleOscillator(
              context,
              masterGain,
              step.bassFrequency,
              "square",
              nextNoteTimeRef.current,
              duration,
              0.3,
              musicOscillatorsRef.current,
            );
          }
          nextNoteTimeRef.current += duration;
          noteIndexRef.current = (noteIndexRef.current + 1) % theme.steps.length;
        }
      };

      scheduleNotes();
      musicTimerRef.current = window.setInterval(
        scheduleNotes,
        MUSIC_SCHEDULER_INTERVAL_MS,
      );
    } catch {
      if (generation === musicGenerationRef.current) stopMusic();
    } finally {
      if (generation === musicGenerationRef.current) {
        musicStartingRef.current = false;
      }
    }
  }, [gameId, getAudioContext, scheduleOscillator, stopMusic]);

  const playTone = useCallback(
    (
      type: OscillatorType,
      startFrequency: number,
      endFrequency: number,
      duration: number,
      volume: number,
    ) => {
      if (!soundEnabledRef.current) return;
      const context = getAudioContext();
      if (!context) return;

      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(startFrequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(
        endFrequency,
        now + duration,
      );
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      effectOscillatorsRef.current.add(oscillator);
      oscillator.onended = () => {
        effectOscillatorsRef.current.delete(oscillator);
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(now);
      oscillator.stop(now + duration);
    },
    [getAudioContext],
  );

  const triggerDamage = useCallback(
    (blocked: boolean) => {
      impactIdRef.current += 1;
      setImpact({ id: impactIdRef.current, blocked });

      if (blocked) {
        playTone("sine", 420, 220, 0.12, 0.08);
      } else {
        playTone("square", 170, 55, 0.2, 0.11);
        if ("vibrate" in navigator) navigator.vibrate(70);
      }

      if (impactTimeoutRef.current !== null) {
        window.clearTimeout(impactTimeoutRef.current);
      }
      impactTimeoutRef.current = window.setTimeout(() => {
        setImpact(null);
        impactTimeoutRef.current = null;
      }, 480);
    },
    [playTone],
  );

  const playSuccess = useCallback(() => {
    playTone("sine", 440, 760, 0.14, 0.07);
  }, [playTone]);

  const clearImpact = useCallback(() => {
    if (impactTimeoutRef.current !== null) {
      window.clearTimeout(impactTimeoutRef.current);
      impactTimeoutRef.current = null;
    }
    setImpact(null);
  }, []);

  useEffect(() => {
    stopMusic();
    if (!soundEnabled) {
      stopOscillators(effectOscillatorsRef.current);
      return;
    }
    if (!musicActive) return;

    void startMusic();
    const resumeMusic = () => void startMusic();
    document.addEventListener("pointerdown", resumeMusic, { once: true });
    document.addEventListener("keydown", resumeMusic, { once: true });
    return () => {
      document.removeEventListener("pointerdown", resumeMusic);
      document.removeEventListener("keydown", resumeMusic);
      stopMusic();
    };
  }, [gameId, musicActive, soundEnabled, startMusic, stopMusic, stopOscillators]);

  useEffect(() => {
    return () => {
      if (impactTimeoutRef.current !== null) {
        window.clearTimeout(impactTimeoutRef.current);
        impactTimeoutRef.current = null;
      }
      const context = audioContextRef.current;
      audioContextRef.current = null;
      stopMusic();
      stopOscillators(effectOscillatorsRef.current);
      if (context && context.state !== "closed") {
        void context.close().catch(() => undefined);
      }
    };
  }, [stopMusic, stopOscillators]);

  return { impact, triggerDamage, playSuccess, clearImpact };
}
