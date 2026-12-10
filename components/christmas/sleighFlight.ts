/**
 * Noel Baba kızağı ve geyik sürüsü uçuşlarının zamanlaması. Saf fonksiyonlar; çizim `SantaSleigh.tsx`'te.
 *
 * Her beş uçuştan biri renkli geyik sürüsü; diğerlerinde Santa kızakla uçar.
 * Uçuşlar farklı ekran kenarlarından girip çıkar ve aralarında 4–9 sn beklenir.
 */
export type FlightKind = "sleigh" | "herd";
export type FlightDirection = "ltr" | "rtl";
export type FlightEdge = "left" | "right" | "top" | "bottom";

export interface FlightPoint {
  edge: FlightEdge;
  xVw: number;
  yVh: number;
}

export interface Flight {
  id: number;
  kind: FlightKind;
  direction: FlightDirection;
  from: FlightPoint;
  to: FlightPoint;
  durationMs: number;
}

export const FIRST_FLIGHT_DELAY_MS = 2_500;
export const MIN_FLIGHT_GAP_MS = 4_000;
export const MAX_FLIGHT_GAP_MS = 9_000;

type Rand = () => number;

const between = (rand: Rand, min: number, max: number) => min + rand() * (max - min);
const EDGES: FlightEdge[] = ["left", "right", "top", "bottom"];

function randomEdge(rand: Rand, excluded?: FlightEdge): FlightEdge {
  const options = EDGES.filter((edge) => edge !== excluded);
  return options[Math.min(options.length - 1, Math.floor(rand() * options.length))];
}

function randomPoint(edge: FlightEdge, rand: Rand): FlightPoint {
  return {
    edge,
    xVw: edge === "left" ? -100 : edge === "right" ? 200 : Math.round(between(rand, 5, 95)),
    yVh: edge === "top" ? -100 : edge === "bottom" ? 120 : Math.round(between(rand, 5, 85)),
  };
}

/** `index` numaralı uçuştan önce beklenecek süre (ms). */
export function nextFlightDelay(index: number, rand: Rand): number {
  if (index === 0) return FIRST_FLIGHT_DELAY_MS;
  return Math.round(between(rand, MIN_FLIGHT_GAP_MS, MAX_FLIGHT_GAP_MS));
}

export function flightKindFor(index: number): FlightKind {
  return index % 5 === 4 ? "herd" : "sleigh";
}

export function planFlight(index: number, rand: Rand): Flight {
  const kind = flightKindFor(index);
  const from = randomPoint(randomEdge(rand), rand);
  const to = randomPoint(randomEdge(rand, from.edge), rand);
  const direction: FlightDirection = to.xVw < from.xVw ? "rtl" : "ltr";
  const durationMs = Math.round(
    kind === "sleigh" ? between(rand, 10_000, 13_000) : between(rand, 7_000, 9_000),
  );
  return { id: index, kind, direction, from, to, durationMs };
}
