import React, { useEffect, useMemo, useState } from "react";
import { BULB_HEIGHT, buildLightString } from "./lightStringGeometry";

/** Görünür genişliği izler; yeniden boyutlandırmada kare başına en fazla bir güncelleme yapar. */
function useViewportWidth(): number {
  const read = () => document.documentElement.clientWidth || window.innerWidth;
  const [width, setWidth] = useState(read);

  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setWidth(read()));
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return width;
}

/**
 * Sayfanın en üstünde asılı ışık dizisi: ince tel ve renkli ampuller. Ampuller `christmas.css`'teki
 * `.xmas-bulb` kuralıyla yumuşakça yanıp söner; azaltılmış harekette sabit yanar. Tıklamayı engellemez.
 */
const LightString: React.FC = () => {
  const width = useViewportWidth();
  const { height, path, bulbs } = useMemo(() => buildLightString(width), [width]);

  return (
    <svg
      data-testid="xmas-lights"
      aria-hidden="true"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="pointer-events-none fixed left-0 top-0 z-[60]"
    >
      <path d={path} fill="none" stroke="rgba(100,130,115,0.85)" strokeWidth="1.4" strokeLinecap="round" />
      {bulbs.map((bulb, index) => (
        <g
          key={index}
          className="xmas-bulb"
          style={{ "--bulb": bulb.color, animationDelay: `${bulb.delay}s` } as React.CSSProperties}
        >
          <rect x={bulb.x - 2.5} y={bulb.y - 1} width={5} height={3} rx={1} fill="#2b3a33" />
          <ellipse cx={bulb.x} cy={bulb.y + BULB_HEIGHT - 4.2} rx={3.8} ry={4.2} fill={bulb.color} />
        </g>
      ))}
    </svg>
  );
};

export default LightString;
