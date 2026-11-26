import type { GameScoreSubmissionResponse } from "../../types";

export type { BossBoostId, ChallengeGameId, MiniGameId } from "../../types";
import type { BossBoostId, ChallengeGameId, MiniGameId } from "../../types";

export interface MiniGameProps {
  boostId: BossBoostId;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onChooseGame: () => void;
  onGoToOrder: () => void;
  challenge?: {
    gameId: ChallengeGameId;
    challengeId: number;
    seed: number;
    startsAt: string;
    endsAt: string;
    opponentScore: number | null;
    onFinish: (score: number) => void;
    /** Oyunun kendi maç sonu ekranından çıkılmak istendiğinde (ör. "Geç" düğmesi). */
    onExit?: () => void;
  };
}

export function createSeededRandom(seed: number): () => number {
  let value = seed | 0;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) / 4_294_967_296;
  };
}

export interface GameResultStat {
  label: string;
  value: string | number;
  tone?: "indigo" | "rose" | "emerald" | "amber";
}

export type GameScoreSubmissionState =
  | { status: "idle" | "saving"; data: null; error: null }
  | { status: "success"; data: GameScoreSubmissionResponse; error: null }
  | { status: "error"; data: null; error: string };
