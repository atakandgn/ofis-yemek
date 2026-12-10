import React from "react";
import Snowfall from "./Snowfall";
import LightString from "./LightString";
import SantaSleigh from "./SantaSleigh";

/** Noel'e özgü efektler: hafif kar yağışı, ışık dizisi ve ara ara geçen Noel Baba kızağı. `App.tsx` yalnızca Noel aktifken bağlar. */
const ChristmasEffects: React.FC = () => (
  <>
    <Snowfall />
    <LightString />
    <SantaSleigh />
  </>
);

export default ChristmasEffects;
