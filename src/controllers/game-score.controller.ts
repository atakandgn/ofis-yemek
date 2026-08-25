import type { NextFunction, Request, Response } from "express";
import { gameScoreService } from "../services/game-score.service.js";

export const gameScoreController = {
  submit(req: Request, res: Response, next: NextFunction): void {
    try {
      res.status(201).json(gameScoreService.submitScore(req.user.id, req.body ?? {}));
    } catch (error) {
      next(error);
    }
  },

  getLeaderboard(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(gameScoreService.getLeaderboard(req.user.id));
    } catch (error) {
      next(error);
    }
  },
};
