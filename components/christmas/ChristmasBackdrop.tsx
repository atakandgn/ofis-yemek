import React from "react";

/**
 * Giriş, kayıt ve profil tamamlama ekranlarının Noel arka planı: gece çamı degradesi ve iki yumuşak parıltı.
 * WebGL kullanmaz; kar yağışı ve ışık dizisi `ChristmasEffects` ile zaten sayfanın üstündedir.
 */
const ChristmasBackdrop: React.FC = () => (
  <div
    aria-hidden="true"
    className="absolute inset-0 overflow-hidden bg-gradient-to-b from-zinc-950 via-zinc-900 to-emerald-950"
  >
    <div className="absolute -left-24 top-1/4 h-[420px] w-[420px] rounded-full bg-indigo-500/20 blur-[120px]" />
    <div className="absolute -right-24 bottom-0 h-[380px] w-[380px] rounded-full bg-amber-400/10 blur-[120px]" />
  </div>
);

export default ChristmasBackdrop;
