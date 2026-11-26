import { useCallback, useEffect, useRef, useState } from "react";
import { gameScoreService } from "../../services/gameScoreService";
import type { BossBoostId, MiniGameId } from "../../types";
import type { GameScoreSubmissionState } from "./gameTypes";

export function useGameScoreSubmission(
  gameId: MiniGameId,
  boostId: BossBoostId,
) {
  const [submission, setSubmission] = useState<GameScoreSubmissionState>({
    status: "idle",
    data: null,
    error: null,
  });
  const mountedRef = useRef(true);
  const submittingRef = useRef(false);
  const lastScoreRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const submit = useCallback(
    async (rawScore: number) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      requestIdRef.current += 1;
      const requestId = requestIdRef.current;
      lastScoreRef.current = rawScore;
      setSubmission({ status: "saving", data: null, error: null });
      try {
        const data = await gameScoreService.submit(gameId, boostId, rawScore);
        if (mountedRef.current && requestId === requestIdRef.current) {
          setSubmission({ status: "success", data, error: null });
          window.dispatchEvent(
            new CustomEvent("foody-game-reward-updated", {
              detail: data.rewardStatus,
            }),
          );
        }
      } catch (error) {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setSubmission({
            status: "error",
            data: null,
            error:
              error instanceof Error ? error.message : "Oyun skoru kaydedilemedi",
          });
        }
      } finally {
        if (requestId === requestIdRef.current) submittingRef.current = false;
      }
    },
    [boostId, gameId],
  );

  const retry = useCallback(() => {
    if (lastScoreRef.current !== null) void submit(lastScoreRef.current);
  }, [submit]);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    lastScoreRef.current = null;
    submittingRef.current = false;
    setSubmission({ status: "idle", data: null, error: null });
  }, []);

  return { submission, submit, retry, reset };
}
