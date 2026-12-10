/**
 * Noel Baba kızağı ve geyik sürüsü uçuşlarının zamanlaması. Saf fonksiyonlar; çizim `SantaSleigh.tsx`'te.
 *
 * Sıra: kızak, sürü, kızak, kızak, sürü, kızak… (her üç uçuştan biri yalnızca geyik sürüsü).
 * İlk uçuş sayfa açıldıktan kısa süre sonra, sonrakiler 35–70 sn arayla.
 */
export type FlightKind = "sleigh" | "herd";
export type FlightDirection = "ltr" | "rtl";

export interface Flight {
  id: number;
  kind: FlightKind;
  direction: FlightDirection;
  /** Ekranın üstünden uzaklık, viewport yüksekliğinin yüzdesi. */
  topVh: number;
  durationMs: number;
}

export const FIRST_FLIGHT_DELAY_MS = 5_000;
export const MIN_FLIGHT_GAP_MS = 35_000;
export const MAX_FLIGHT_GAP_MS = 70_000;

type Rand = () => number;

const between = (rand: Rand, min: number, max: number) => min + rand() * (max - min);

/** `index` numaralı uçuştan önce beklenecek süre (ms). */
export function nextFlightDelay(index: number, rand: Rand): number {
  if (index === 0) return FIRST_FLIGHT_DELAY_MS;
  return Math.round(between(rand, MIN_FLIGHT_GAP_MS, MAX_FLIGHT_GAP_MS));
}

export function flightKindFor(index: number): FlightKind {
  return index % 3 === 1 ? "herd" : "sleigh";
}

export function planFlight(index: number, rand: Rand): Flight {
  const kind = flightKindFor(index);
  // İlk geçiş hep soldan sağa: okuma yönünde girsin, gözden kaçmasın.
  const direction: FlightDirection = index === 0 || rand() < 0.5 ? "ltr" : "rtl";
  const topVh = Math.round(kind === "sleigh" ? between(rand, 12, 32) : between(rand, 6, 16));
  const durationMs = Math.round(
    kind === "sleigh" ? between(rand, 10_000, 13_000) : between(rand, 7_000, 9_000),
  );
  return { id: index, kind, direction, topVh, durationMs };
}
