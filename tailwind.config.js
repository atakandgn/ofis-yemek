import plugin from 'tailwindcss/plugin.js';
import { paletteColors, stockVariables, christmasVariables } from './theme/palette.js';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'selector',
  content: ['./index.html', './App.tsx', './pages/**/*.tsx', './components/**/*.{ts,tsx}', './context/**/*.tsx', './src/utils/gameBadges.ts'],
  theme: {
    // Renkler CSS değişkenlerine bağlıdır (theme/palette.js). Varsayılan değerler Tailwind'inkiyle aynıdır;
    // <html data-theme="christmas"> altında değişkenler Noel renkleriyle değişir.
    extend: { colors: paletteColors() },
  },
  plugins: [
    plugin(({ addBase, addVariant }) => {
      addBase({
        ':root': stockVariables(),
        ':root[data-theme="christmas"]': christmasVariables(),
      });
      // Tek tük Noel'e özgü ayarlar için: class="bg-[#0b0d22] xmas:bg-[#0d1a15]"
      addVariant('xmas', ':root[data-theme="christmas"] &');
    }),
  ],
};
