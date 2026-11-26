import { useCallback, useEffect, useRef, useState } from "react";
import type { HeadBallEvent } from "../../src/realtime/headballRules";
import { HeadBallAudio } from "./headballAudio";

export const HEADBALL_SOUND_STORAGE_KEY = "ete-headball-sound";

function savedEnabled(): boolean {
  try {
    return window.localStorage.getItem(HEADBALL_SOUND_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/**
 * Tarayıcılar ses çalmaya ancak kullanıcı etkileşiminden sonra izin verir.
 * Bu yüzden ses bağlamı ilk tuş/dokunuşta oluşturulur; oyuncu zaten tuşlara basarak oynar.
 */
export function useHeadBallAudio() {
  const [enabled, setEnabled] = useState(savedEnabled);
  const [unlocked, setUnlocked] = useState(false);
  const contextRef = useRef<AudioContext | null>(null);
  const engineRef = useRef<HeadBallAudio | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const unlock = useCallback(() => {
    if (engineRef.current) {
      if (contextRef.current?.state === "suspended") void contextRef.current.resume().catch(() => undefined);
      return;
    }
    const AudioContextClass =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      const context = new AudioContextClass();
      contextRef.current = context;
      engineRef.current = new HeadBallAudio(context);
      if (context.state === "suspended") void context.resume().catch(() => undefined);
      if (enabledRef.current) engineRef.current.startCrowd();
      setUnlocked(true);
    } catch {
      engineRef.current = null;
    }
  }, []);

  useEffect(() => {
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    const handler = () => unlock();
    events.forEach((name) => window.addEventListener(name, handler, { passive: true }));
    return () => events.forEach((name) => window.removeEventListener(name, handler));
  }, [unlock]);

  // Sekme arka plandayken tribün sesi çalmasın.
  useEffect(() => {
    const onVisibility = () => {
      const context = contextRef.current;
      if (!context) return;
      if (document.hidden) void context.suspend().catch(() => undefined);
      else if (enabledRef.current) void context.resume().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const toggle = useCallback(() => {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);
    try {
      window.localStorage.setItem(HEADBALL_SOUND_STORAGE_KEY, String(next));
    } catch {
      // Tercih yalnızca bu oturumda geçerli kalır.
    }
    unlock();
    const engine = engineRef.current;
    if (!engine) return;
    if (next) engine.startCrowd();
    else engine.silence();
  }, [unlock]);

  const playEvent = useCallback((event: HeadBallEvent) => {
    if (enabledRef.current) engineRef.current?.play(event);
  }, []);

  const setExcitement = useCallback((value: number) => {
    if (enabledRef.current) engineRef.current?.setExcitement(value);
  }, []);

  const matchEnd = useCallback((result: "win" | "lose" | "draw") => {
    if (enabledRef.current) engineRef.current?.matchEnd(result);
  }, []);

  const lastSeconds = useCallback(() => {
    if (enabledRef.current) engineRef.current?.lastSeconds();
  }, []);

  const countdownTick = useCallback((secondsLeft: number) => {
    if (enabledRef.current) engineRef.current?.countdownTick(secondsLeft);
  }, []);

  useEffect(() => () => {
    engineRef.current?.dispose();
    engineRef.current = null;
    const context = contextRef.current;
    contextRef.current = null;
    if (context && context.state !== "closed") void context.close().catch(() => undefined);
  }, []);

  return { enabled, unlocked, toggle, unlock, playEvent, setExcitement, matchEnd, lastSeconds, countdownTick };
}
