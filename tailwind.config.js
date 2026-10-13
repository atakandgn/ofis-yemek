/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'selector',
  content: ['./index.html', './App.tsx', './pages/**/*.tsx', './components/**/*.{ts,tsx}', './context/**/*.tsx', './src/utils/gameBadges.ts'],
  theme: { extend: {} },
  plugins: [],
};
