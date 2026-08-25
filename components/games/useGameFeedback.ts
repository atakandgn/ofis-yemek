import { useCallback, useEffect, useRef, useState } from "react";

export interface GameImpact {
  id: number;
  blocked: boolean;
}

export function useGameFeedback(soundEnabled: boolean) {
  const [impact, setImpact] = useState<GameImpact | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const impactIdRef = useRef(0);
  const impactTimeoutRef = useRef<number | null>(null);

  const getAudioContext = useCallback(() => {
    const AudioContextConstructor =
      window.AudioContext ??
      (window as typeof window & {
        webkitAudioContext?: typeof AudioContext;
      }).webkitAudioContext;
    if (!AudioContextConstructor) return null;

    const context = audioContextRef.current ?? new AudioContextConstructor();
    audioContextRef.current = context;
    if (context.state === "suspended") void context.resume();
    return context;
  }, []);

  const playTone = useCallback(
    (
      type: OscillatorType,
      startFrequency: number,
      endFrequency: number,
      duration: number,
      volume: number,
    ) => {
      if (!soundEnabled) return;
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
      oscillator.start(now);
      oscillator.stop(now + duration);
    },
    [getAudioContext, soundEnabled],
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
    return () => {
      if (impactTimeoutRef.current !== null) {
        window.clearTimeout(impactTimeoutRef.current);
      }
      if (audioContextRef.current?.state !== "closed") {
        void audioContextRef.current?.close();
      }
    };
  }, []);

  return { impact, triggerDamage, playSuccess, clearImpact };
}
