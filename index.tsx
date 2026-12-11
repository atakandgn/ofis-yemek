
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { CHRISTMAS_THEME_ENABLED } from './constants';
import {
  THEME_PRESET_STORAGE_KEY,
  applyThemeAttribute,
  readStored,
  resolveThemePreset,
} from './utils/themePreset';

// Noel renkleri React açılmadan gelsin: özniteliği ilk boyamadan önce uygula (renk parlaması olmaz).
applyThemeAttribute(
  document.documentElement,
  resolveThemePreset({
    enabled: CHRISTMAS_THEME_ENABLED,
    stored: readStored(THEME_PRESET_STORAGE_KEY),
  }),
);

// Halı Saha davet linki (?halisaha=KOD): giriş sayfasına yönlendirilse bile kod kaybolmasın.
// Kod oturumda saklanır, adres çubuğu temizlenir; meydan okuma penceresi giriş sonrası lobiye katılır.
const haliSahaCode = new URLSearchParams(window.location.search).get('halisaha');
if (haliSahaCode) {
  sessionStorage.setItem('halisaha:join', haliSahaCode);
  const url = new URL(window.location.href);
  url.searchParams.delete('halisaha');
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
