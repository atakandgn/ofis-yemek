import React from "react";

/** Logonun köşesine konan küçük Noel baba şapkası (satır içi SVG, dekoratif). */
const SantaHat: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
    <path d="M8 46C10 24 24 6 46 10C44 20 50 32 58 46Z" fill="#c0213a" />
    <path d="M12 44C15 26 27 12 44 12" fill="none" stroke="#e05a6e" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
    <rect x="4" y="42" width="58" height="13" rx="6.5" fill="#fffdf7" />
    <circle cx="47" cy="10" r="6.5" fill="#fffdf7" />
  </svg>
);

export default SantaHat;
