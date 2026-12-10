import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import { CHRISTMAS_THEME_ENABLED } from "../constants";
import {
  DEFAULT_THEME_HUE,
  THEME_HUE_STORAGE_KEY,
  THEME_PRESET_STORAGE_KEY,
  ThemePreset,
  applyThemeAttribute,
  parseStoredHue,
  readStored,
  resolveThemePreset,
  writeStored,
} from "../utils/themePreset";

interface ThemeColorContextType {
  hue: number;
  /** Kendi rengini seçer ve Noel'den çıkar. */
  setHue: (hue: number) => void;
  preset: ThemePreset;
  isChristmas: boolean;
  /** Noel bayrağı açık mı: seçicide Noel seçeneği gösterilir. */
  christmasAvailable: boolean;
  selectChristmas: () => void;
}

const ThemeColorContext = createContext<ThemeColorContextType>({
  hue: DEFAULT_THEME_HUE,
  setHue: () => {},
  preset: "custom",
  isChristmas: false,
  christmasAvailable: false,
  selectChristmas: () => {},
});

export const useThemeColor = () => useContext(ThemeColorContext);

// Generate HSL color for a given hue and shade
const shade = (h: number, s: number, l: number) => `hsl(${h}, ${s}%, ${l}%)`;
const shadeA = (h: number, s: number, l: number, a: number) =>
  `hsla(${h}, ${s}%, ${l}%, ${a})`;

// Palette config: [saturation, lightness]
const PALETTE: Record<string, [number, number]> = {
  "50": [100, 97],
  "100": [96, 93],
  "200": [93, 86],
  "300": [87, 76],
  "400": [80, 64],
  "500": [73, 54],
  "600": [67, 44],
  "700": [63, 36],
  "800": [57, 29],
  "900": [50, 22],
  "950": [47, 13],
};

const generateCSS = (hue: number): string => {
  const h = hue;
  const h2 = (hue + 15) % 360; // secondary (violet offset)
  const h3 = (hue + 30) % 360; // tertiary (purple offset)

  const p = (s: string) => {
    const [sat, lit] = PALETTE[s];
    return shade(h, sat, lit);
  };
  const pA = (s: string, a: number) => {
    const [sat, lit] = PALETTE[s];
    return shadeA(h, sat, lit, a);
  };
  const v = (s: string) => {
    const [sat, lit] = PALETTE[s];
    return shade(h2, sat, lit);
  };
  const vA = (s: string, a: number) => {
    const [sat, lit] = PALETTE[s];
    return shadeA(h2, sat, lit, a);
  };
  const pr = (s: string) => {
    const [sat, lit] = PALETTE[s];
    return shade(h3, sat, lit);
  };
  const prA = (s: string, a: number) => {
    const [sat, lit] = PALETTE[s];
    return shadeA(h3, sat, lit, a);
  };

  const shades = [
    "50",
    "100",
    "200",
    "300",
    "400",
    "500",
    "600",
    "700",
    "800",
    "900",
    "950",
  ];
  const opacities = [10, 20, 30, 50];

  let css = "/* Dynamic Theme Colors */\n";

  for (const s of shades) {
    const pc = p(s);
    const vc = v(s);
    const prc = pr(s);

    // ─── INDIGO → PRIMARY ───
    // bg
    css += `.bg-indigo-${s}{background-color:${pc}!important}\n`;
    css += `.dark .dark\\:bg-indigo-${s}{background-color:${pc}!important}\n`;
    css += `.hover\\:bg-indigo-${s}:hover{background-color:${pc}!important}\n`;
    css += `.dark .dark\\:hover\\:bg-indigo-${s}:hover{background-color:${pc}!important}\n`;
    // text
    css += `.text-indigo-${s}{color:${pc}!important}\n`;
    css += `.dark .dark\\:text-indigo-${s}{color:${pc}!important}\n`;
    css += `.hover\\:text-indigo-${s}:hover{color:${pc}!important}\n`;
    css += `.dark .dark\\:hover\\:text-indigo-${s}:hover{color:${pc}!important}\n`;
    // border
    css += `.border-indigo-${s}{border-color:${pc}!important}\n`;
    css += `.dark .dark\\:border-indigo-${s}{border-color:${pc}!important}\n`;
    css += `.hover\\:border-indigo-${s}:hover{border-color:${pc}!important}\n`;
    css += `.dark .dark\\:hover\\:border-indigo-${s}:hover{border-color:${pc}!important}\n`;
    css += `.focus\\:border-indigo-${s}:focus{border-color:${pc}!important}\n`;
    // ring
    css += `.ring-indigo-${s}{--tw-ring-color:${pc}!important}\n`;
    css += `.dark .dark\\:ring-indigo-${s}{--tw-ring-color:${pc}!important}\n`;
    css += `.focus\\:ring-indigo-${s}:focus{--tw-ring-color:${pc}!important}\n`;
    // border opacity variants
    for (const op of opacities) {
      const a = op / 100;
      css += `.border-indigo-${s}\\/${op}{border-color:${pA(s, a)}!important}\n`;
      css += `.dark .dark\\:border-indigo-${s}\\/${op}{border-color:${pA(s, a)}!important}\n`;
      css += `.hover\\:border-indigo-${s}\\/${op}:hover{border-color:${pA(s, a)}!important}\n`;
      css += `.dark .dark\\:hover\\:border-indigo-${s}\\/${op}:hover{border-color:${pA(s, a)}!important}\n`;
    }
    // gradient
    css += `.from-indigo-${s}{--tw-gradient-from:${pc} var(--tw-gradient-from-position)!important;--tw-gradient-to:${pA(s, 0)} var(--tw-gradient-to-position)!important}\n`;
    css += `.to-indigo-${s}{--tw-gradient-to:${pc} var(--tw-gradient-to-position)!important}\n`;
    css += `.hover\\:from-indigo-${s}:hover{--tw-gradient-from:${pc} var(--tw-gradient-from-position)!important;--tw-gradient-to:${pA(s, 0)} var(--tw-gradient-to-position)!important}\n`;
    css += `.hover\\:to-indigo-${s}:hover{--tw-gradient-to:${pc} var(--tw-gradient-to-position)!important}\n`;
    css += `.dark .dark\\:from-indigo-${s}{--tw-gradient-from:${pc} var(--tw-gradient-from-position)!important}\n`;
    css += `.dark .dark\\:to-indigo-${s}{--tw-gradient-to:${pc} var(--tw-gradient-to-position)!important}\n`;
    // shadow
    css += `.shadow-indigo-${s}{--tw-shadow-color:${pc}!important}\n`;

    // opacity variants
    for (const op of opacities) {
      const a = op / 100;
      css += `.bg-indigo-${s}\\/${op}{background-color:${pA(s, a)}!important}\n`;
      css += `.dark .dark\\:bg-indigo-${s}\\/${op}{background-color:${pA(s, a)}!important}\n`;
      css += `.hover\\:bg-indigo-${s}\\/${op}:hover{background-color:${pA(s, a)}!important}\n`;
      css += `.dark .dark\\:hover\\:bg-indigo-${s}\\/${op}:hover{background-color:${pA(s, a)}!important}\n`;
      css += `.ring-indigo-${s}\\/${op}{--tw-ring-color:${pA(s, a)}!important}\n`;
      css += `.dark .dark\\:ring-indigo-${s}\\/${op}{--tw-ring-color:${pA(s, a)}!important}\n`;
      css += `.focus\\:ring-indigo-${s}\\/${op}:focus{--tw-ring-color:${pA(s, a)}!important}\n`;
      css += `.shadow-indigo-${s}\\/${op}{--tw-shadow-color:${pA(s, a)}!important}\n`;
    }

    // ─── VIOLET → SECONDARY ───
    css += `.bg-violet-${s}{background-color:${vc}!important}\n`;
    css += `.dark .dark\\:bg-violet-${s}{background-color:${vc}!important}\n`;
    css += `.text-violet-${s}{color:${vc}!important}\n`;
    css += `.dark .dark\\:text-violet-${s}{color:${vc}!important}\n`;
    css += `.from-violet-${s}{--tw-gradient-from:${vc} var(--tw-gradient-from-position)!important;--tw-gradient-to:${vA(s, 0)} var(--tw-gradient-to-position)!important}\n`;
    css += `.to-violet-${s}{--tw-gradient-to:${vc} var(--tw-gradient-to-position)!important}\n`;
    css += `.hover\\:from-violet-${s}:hover{--tw-gradient-from:${vc} var(--tw-gradient-from-position)!important}\n`;
    css += `.hover\\:to-violet-${s}:hover{--tw-gradient-to:${vc} var(--tw-gradient-to-position)!important}\n`;
    css += `.dark .dark\\:from-violet-${s}{--tw-gradient-from:${vc} var(--tw-gradient-from-position)!important}\n`;
    css += `.dark .dark\\:to-violet-${s}{--tw-gradient-to:${vc} var(--tw-gradient-to-position)!important}\n`;
    css += `.border-violet-${s}{border-color:${vc}!important}\n`;
    for (const op of opacities) {
      css += `.bg-violet-${s}\\/${op}{background-color:${vA(s, op / 100)}!important}\n`;
      css += `.dark .dark\\:bg-violet-${s}\\/${op}{background-color:${vA(s, op / 100)}!important}\n`;
    }

    // ─── PURPLE → TERTIARY ───
    css += `.bg-purple-${s}{background-color:${prc}!important}\n`;
    css += `.dark .dark\\:bg-purple-${s}{background-color:${prc}!important}\n`;
    css += `.text-purple-${s}{color:${prc}!important}\n`;
    css += `.dark .dark\\:text-purple-${s}{color:${prc}!important}\n`;
    css += `.from-purple-${s}{--tw-gradient-from:${prc} var(--tw-gradient-from-position)!important}\n`;
    css += `.to-purple-${s}{--tw-gradient-to:${prc} var(--tw-gradient-to-position)!important}\n`;
    css += `.via-purple-${s}{--tw-gradient-via:${prc} var(--tw-gradient-via-position)!important}\n`;
    css += `.border-purple-${s}{border-color:${prc}!important}\n`;
    for (const op of opacities) {
      css += `.bg-purple-${s}\\/${op}{background-color:${prA(s, op / 100)}!important}\n`;
      css += `.dark .dark\\:bg-purple-${s}\\/${op}{background-color:${prA(s, op / 100)}!important}\n`;
    }
  }

  return css;
};

export const ThemeColorProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hue, setHueState] = useState<number>(() =>
    parseStoredHue(readStored(THEME_HUE_STORAGE_KEY)),
  );
  const [preset, setPreset] = useState<ThemePreset>(() =>
    resolveThemePreset({
      enabled: CHRISTMAS_THEME_ENABLED,
      stored: readStored(THEME_PRESET_STORAGE_KEY),
    }),
  );

  // Kendi rengini seçen kullanıcı Noel'den çıkar; Noel bir daha zorlanmaz.
  const setHue = useCallback((h: number) => {
    setHueState(h);
    setPreset("custom");
    writeStored(THEME_HUE_STORAGE_KEY, h.toString());
    writeStored(THEME_PRESET_STORAGE_KEY, "custom");
  }, []);

  const selectChristmas = useCallback(() => {
    if (!CHRISTMAS_THEME_ENABLED) return;
    setPreset("christmas");
    writeStored(THEME_PRESET_STORAGE_KEY, "christmas");
  }, []);

  useEffect(() => {
    // Noel'de renkleri <html data-theme="christmas"> altındaki değişkenler taşır; ton CSS'i boşaltılır.
    applyThemeAttribute(document.documentElement, preset);

    const STYLE_ID = "dynamic-theme-colors";
    let styleEl = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = preset === "christmas" ? "" : generateCSS(hue);

    return () => {
      // Don't remove on unmount to avoid flash
    };
  }, [preset, hue]);

  return (
    <ThemeColorContext.Provider
      value={{
        hue,
        setHue,
        preset,
        isChristmas: preset === "christmas",
        christmasAvailable: CHRISTMAS_THEME_ENABLED,
        selectChristmas,
      }}
    >
      {children}
    </ThemeColorContext.Provider>
  );
};

export default ThemeColorContext;
