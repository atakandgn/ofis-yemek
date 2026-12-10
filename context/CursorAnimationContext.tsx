import React, {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";

interface CursorAnimationContextType {
  cursorAnimationEnabled: boolean;
  rainbowMode: boolean;

  setCursorAnimationEnabled: (enabled: boolean) => void;
  setRainbowMode: (enabled: boolean) => void;

  toggleCursorAnimation: () => void;
  toggleRainbowMode: () => void;
}

const CursorAnimationContext = createContext<CursorAnimationContextType>({
  cursorAnimationEnabled: true,
  rainbowMode: false,

  setCursorAnimationEnabled: () => {},
  setRainbowMode: () => {},

  toggleCursorAnimation: () => {},
  toggleRainbowMode: () => {},
});

export const useCursorAnimation = () =>
  useContext(CursorAnimationContext);

export const CursorAnimationProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  /*
   * Cursor animasyonu
   *
   * localStorage'da değer yoksa:
   * default = true (dokunmatik / azaltılmış hareket: false)
   */
  const [cursorAnimationEnabled, setCursorAnimationState] =
    useState<boolean>(() => {
      if (typeof window === "undefined") {
        return true;
      }

      const saved = localStorage.getItem("cursorAnimation");
      if (saved !== null) return saved === "true";

      // Tercih yoksa: dokunmatik cihazlarda ve "hareketi azalt" açıkken kapalı başlar.
      const prefersLessMotion = window.matchMedia?.(
        "(pointer: coarse), (prefers-reduced-motion: reduce)",
      ).matches;
      return !prefersLessMotion;
    });

  /*
   * Rainbow mode
   *
   * localStorage'da değer yoksa:
   * default = false
   */
  const [rainbowMode, setRainbowModeState] =
    useState<boolean>(() => {
      if (typeof window === "undefined") {
        return false;
      }

      const saved = localStorage.getItem("cursorRainbowMode");

      return saved === null ? false : saved === "true";
    });

  /*
   * Cursor animasyonunu belirli bir değere ayarla
   */
  const setCursorAnimationEnabled = useCallback(
    (enabled: boolean) => {
      setCursorAnimationState(enabled);

      localStorage.setItem(
        "cursorAnimation",
        String(enabled),
      );
    },
    [],
  );

  /*
   * Cursor animasyonunu aç / kapat
   */
  const toggleCursorAnimation = useCallback(() => {
    setCursorAnimationState((prev) => {
      const next = !prev;

      localStorage.setItem(
        "cursorAnimation",
        String(next),
      );

      return next;
    });
  }, []);

  /*
   * Rainbow modunu belirli bir değere ayarla
   */
  const setRainbowMode = useCallback((enabled: boolean) => {
    setRainbowModeState(enabled);

    localStorage.setItem(
      "cursorRainbowMode",
      String(enabled),
    );
  }, []);

  /*
   * Rainbow mode aç / kapat
   */
  const toggleRainbowMode = useCallback(() => {
    setRainbowModeState((prev) => {
      const next = !prev;

      localStorage.setItem(
        "cursorRainbowMode",
        String(next),
      );

      return next;
    });
  }, []);

  return (
    <CursorAnimationContext.Provider
      value={{
        cursorAnimationEnabled,
        rainbowMode,

        setCursorAnimationEnabled,
        setRainbowMode,

        toggleCursorAnimation,
        toggleRainbowMode,
      }}
    >
      {children}
    </CursorAnimationContext.Provider>
  );
};

export default CursorAnimationContext;