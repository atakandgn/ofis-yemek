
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
