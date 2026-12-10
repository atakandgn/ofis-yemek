import React, { useState, useRef, useEffect } from 'react';
import { Check, TreePine } from 'lucide-react';
import { useThemeColor } from '../context/ThemeColorContext';

const PRESET_COLORS: { name: string; hue: number; hex?: string }[] = [
  { name: 'İndigo', hue: 234 },
  { name: 'Mavi', hue: 217 },
  { name: 'Gökyüzü', hue: 199 },
  { name: 'Cyan', hue: 187 },
  { name: 'ETE Yeşili', hue: 167, hex: '#347768' },
  { name: 'Teal', hue: 168 },
  { name: 'Zümrüt', hue: 152 },
  { name: 'Yeşil', hue: 142 },
  { name: 'Lime', hue: 82 },
  { name: 'Sarı', hue: 48 },
  { name: 'Amber', hue: 38 },
  { name: 'Turuncu', hue: 25 },
  { name: 'Kırmızı', hue: 0 },
  { name: 'Gül', hue: 350 },
  { name: 'Pembe', hue: 330 },
  { name: 'Fuşya', hue: 292 },
  { name: 'Mor', hue: 270 },
  { name: 'Violet', hue: 258 },
];

// Noel temasının renk şeridi: kızılcık, altın, çam yeşili
const CHRISTMAS_STRIP = 'linear-gradient(90deg, #c0213a, #e3a82b, #2f9e6a)';

const ColorPicker: React.FC = () => {
  const { hue, setHue, isChristmas, christmasAvailable, selectChristmas } = useThemeColor();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const currentColor = `hsl(${hue}, 67%, 44%)`;
  const currentName = isChristmas ? 'Noel' : PRESET_COLORS.find(c => c.hue === hue)?.name || 'Özel';
  const swatchStyle = isChristmas ? { background: CHRISTMAS_STRIP } : { backgroundColor: currentColor };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="p-3 bg-slate-100 dark:bg-zinc-700 rounded-2xl hover:scale-105 transition-all shadow-sm group relative"
        title="Tema Rengini Değiştir"
      >
        <div
          className="w-5 h-5 rounded-full ring-2 ring-white dark:ring-zinc-600 transition-colors shadow-inner"
          style={swatchStyle}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-[100] w-72 bg-white dark:bg-zinc-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-600 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-zinc-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-slate-800 dark:text-white">Tema Rengi</p>
                <p className="text-xs text-slate-400 dark:text-zinc-500">{currentName}</p>
              </div>
              <div
                className="w-8 h-8 rounded-xl shadow-md transition-colors"
                style={swatchStyle}
              />
            </div>
          </div>

          {/* Noel teması */}
          {christmasAvailable && (
            <div className="px-3 pt-3">
              <button
                type="button"
                onClick={selectChristmas}
                aria-pressed={isChristmas}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all hover:scale-[1.01] ${
                  isChristmas
                    ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200 dark:bg-indigo-950/30 dark:ring-indigo-900'
                    : 'border-slate-200 hover:border-indigo-300 dark:border-zinc-600'
                }`}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white shadow-inner"
                  style={{ background: CHRISTMAS_STRIP }}
                >
                  <TreePine className="h-5 w-5 drop-shadow" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-slate-800 dark:text-white">Noel</span>
                  <span className="block text-xs text-slate-400 dark:text-zinc-500">Kar yağışı ve ışık dizisiyle</span>
                </span>
                {isChristmas && <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />}
              </button>
            </div>
          )}

          {/* Preset Colors Grid */}
          <div className="p-3">
            <p className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mb-2 px-1">Hazır Renkler</p>
            <div className="grid grid-cols-6 gap-2">
              {PRESET_COLORS.map((color) => {
                const isSelected = !isChristmas && color.hue === hue;
                const bgColor = color.hex ?? `hsl(${color.hue}, 67%, 44%)`;

                return (
                  <button
                    key={color.hue}
                    onClick={() => setHue(color.hue)}
                    title={color.name}
                    className={`group/swatch relative w-full aspect-square rounded-xl transition-all hover:scale-110 ${
                      isSelected ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-zinc-800 scale-110' : ''
                    }`}
                    style={{
                      backgroundColor: bgColor,
                      ...(isSelected ? { boxShadow: `0 0 0 2px ${bgColor}` } : {}),
                    }}
                  >
                    {isSelected && (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-white absolute inset-0 m-auto drop-shadow" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    )}
                    {/* Tooltip */}
                    <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-slate-800 dark:bg-zinc-600 text-white text-[10px] font-medium rounded whitespace-nowrap opacity-0 group-hover/swatch:opacity-100 transition-opacity pointer-events-none">
                      {color.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Hue Slider */}
          <div className="px-4 pb-4 pt-1">
            <p className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mb-2">Özel Renk</p>
            <div className="relative">
              <input
                type="range"
                min="0"
                max="359"
                value={hue}
                onChange={(e) => setHue(parseInt(e.target.value))}
                className="w-full h-3 rounded-full appearance-none cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none
                  [&::-webkit-slider-thumb]:w-5
                  [&::-webkit-slider-thumb]:h-5
                  [&::-webkit-slider-thumb]:rounded-full
                  [&::-webkit-slider-thumb]:bg-white
                  [&::-webkit-slider-thumb]:shadow-lg
                  [&::-webkit-slider-thumb]:border-2
                  [&::-webkit-slider-thumb]:border-slate-300
                  [&::-webkit-slider-thumb]:dark:border-zinc-500
                  [&::-webkit-slider-thumb]:cursor-pointer
                  [&::-webkit-slider-thumb]:transition-transform
                  [&::-webkit-slider-thumb]:hover:scale-125
                  [&::-moz-range-thumb]:w-5
                  [&::-moz-range-thumb]:h-5
                  [&::-moz-range-thumb]:rounded-full
                  [&::-moz-range-thumb]:bg-white
                  [&::-moz-range-thumb]:shadow-lg
                  [&::-moz-range-thumb]:border-2
                  [&::-moz-range-thumb]:border-slate-300
                  [&::-moz-range-thumb]:cursor-pointer
                "
                style={{
                  background: `linear-gradient(to right,
                    hsl(0,75%,50%), hsl(30,75%,50%), hsl(60,75%,50%),
                    hsl(90,75%,50%), hsl(120,75%,50%), hsl(150,75%,50%),
                    hsl(180,75%,50%), hsl(210,75%,50%), hsl(240,75%,50%),
                    hsl(270,75%,50%), hsl(300,75%,50%), hsl(330,75%,50%),
                    hsl(359,75%,50%)
                  )`,
                }}
              />
              <div className="flex justify-between mt-1.5">
                <span className="text-[10px] text-slate-400 dark:text-zinc-500 tabular-nums">{hue}°</span>
                <div
                  className="w-4 h-4 rounded-md shadow-sm"
                  style={{ backgroundColor: currentColor }}
                />
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="px-4 pb-3">
            <div
              className="h-2 rounded-full transition-colors"
              style={{
                background: `linear-gradient(to right, hsl(${hue}, 100%, 97%), hsl(${hue}, 67%, 44%), hsl(${hue}, 47%, 13%))`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ColorPicker;
