// Standalone dev-only fixture: no authentication, no real score/API writes.
import React, { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import CourierRouteGame from "../../components/games/CourierRouteGame";
import type { BossBoostId } from "../../types";

const params = new URLSearchParams(location.search);
const boost = (params.get("boost") ?? "ayran") as BossBoostId;
// Manual play uses real randomness. Only the explicit automation scenario
// keeps the center clear; ?seed=42 provides reproducible varied layouts.
if (params.has("seed")) {
  let seed = Math.max(1, Number(params.get("seed")) || 1);
  Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
} else if (params.get("scripted") === "1") Math.random = () => 0.5;
const scoreCalls: unknown[] = [];
Object.assign(window, { courierTest: { scoreCalls } });
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  if (String(input).includes("/games/scores")) {
    scoreCalls.push(JSON.parse(String(init?.body)));
    // Intentional failure exercises the existing retry UX without touching data.
    return new Response(JSON.stringify({ error: "Test: skor servisi çevrimdışı" }), { status: 503 });
  }
  return realFetch(input, init);
};

function Fixture() {
  const [sound, setSound] = useState(false);
  const [open, setOpen] = useState(true);
  return <main style={{ maxWidth: 680, margin: "12px auto", background: "white", borderRadius: 24 }}>
    {open ? <CourierRouteGame boostId={boost} soundEnabled={sound} onToggleSound={() => setSound((value) => !value)} onChooseGame={() => setOpen(false)} onGoToOrder={() => setOpen(false)} /> : <p>Oyun kapatıldı</p>}
  </main>;
}
createRoot(document.getElementById("root")!).render(<StrictMode><Fixture /></StrictMode>);
