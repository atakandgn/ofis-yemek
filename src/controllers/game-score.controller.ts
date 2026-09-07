import type { NextFunction, Request, Response } from "express";
import { gameScoreService } from "../services/game-score.service.js";
import { gameSeasonService } from "../services/game-season.service.js";
import { gameBadgeService } from "../services/game-badge.service.js";
import { gameRewardService } from "../services/game-reward.service.js";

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
      res.json(gameScoreService.getLeaderboard(req.user.id, req.query.season));
    } catch (error) {
      next(error);
    }
  },

  getSeasons(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(gameSeasonService.list());
    } catch (error) {
      next(error);
    }
  },

  getMyBadges(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(gameBadgeService.getForUser(req.user.id));
    } catch (error) {
      next(error);
    }
  },

  equipBadge(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(gameBadgeService.equip(req.user.id, req.body ?? {}));
    } catch (error) {
      next(error);
    }
  },

  getMyRewards(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(gameRewardService.getStatus(req.user.id));
    } catch (error) {
      next(error);
    }
  },

  spinReward(req: Request, res: Response, next: NextFunction): void {
    try {
      res.status(201).json(gameRewardService.spin(req.user.id));
    } catch (error) {
      next(error);
    }
  },

  awakenReward(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(gameRewardService.awaken(req.user.id));
    } catch (error) {
      next(error);
    }
  },
};
