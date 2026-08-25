import type { GameScoreSubmissionResponse } from "../../types";

export type { BossBoostId, MiniGameId } from "../../types";
import type { BossBoostId } from "../../types";

export interface MiniGameProps {
  boostId: BossBoostId;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onChooseGame: () => void;
  onGoToOrder: () => void;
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
