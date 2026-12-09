import React from "react";
import Snowfall from "./Snowfall";
import LightString from "./LightString";

/** Noel'e özgü efektler: hafif kar yağışı ve ışık dizisi. `App.tsx` yalnızca Noel aktifken bağlar. */
const ChristmasEffects: React.FC = () => (
  <>
    <Snowfall />
    <LightString />
  </>
);

export default ChristmasEffects;
