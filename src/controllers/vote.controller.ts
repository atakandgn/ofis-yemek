import type { Request, Response, NextFunction } from "express";
import { voteRepo } from "../repositories/vote.repo.js";
import { restaurantRepo } from "../repositories/restaurant.repo.js";
import { publish } from "../realtime/sseHub.js";
import { gameBadgeService } from "../services/game-badge.service.js";
import { ANTEPLIOGLU_BAN_REASON, isAntepliogluName } from "../utils/restaurantVoteBan.js";

function buildPayload() {
  const votes = voteRepo.getVoteCounts();
  const suggestions = voteRepo.getSuggestions();
  return { votes, suggestions };
}

export const voteController = {
  getVotes(req: Request, res: Response, next: NextFunction) {
    try {
      const { votes, suggestions } = buildPayload();
      const restaurants = restaurantRepo.getAll();
      const rawVote = req.user ? voteRepo.getUserVote(req.user.id) : null;
      res.json({
        votes,
        suggestions,
        restaurants,
        userVote: rawVote?.restaurantId ?? null,
        userSuggestion: rawVote?.customName ?? null,
      });    } catch (e) {
      next(e);
    }
  },

  vote(req: Request, res: Response, next: NextFunction) {
    try {
      const { restaurantId, customName } = req.body as {
        restaurantId?: number;
        customName?: string;
      };
      const userId = req.user.id;
      const previousVote = voteRepo.getUserVote(userId);

      // If customName is provided, it's an "other" suggestion (no restaurantId needed)
      if (customName !== undefined) {
        if (!customName.trim()) {
          res.status(400).json({ error: "Dükkan adı boş olamaz" });
          return;
        }
        if (isAntepliogluName(customName)) {
          res.status(403).json({ error: ANTEPLIOGLU_BAN_REASON });
          return;
        }
        voteRepo.vote(userId, null, customName.trim());
        voteRepo.recordSuggestion(userId);
      } else {
        if (!restaurantId || typeof restaurantId !== "number") {
          res.status(400).json({ error: "Geçerli bir restoran ID gerekli" });
          return;
        }
        const restaurant = restaurantRepo.findById(restaurantId);
        if (!restaurant) {
          res.status(404).json({ error: "Restoran bulunamadı" });
          return;
        }
        if (restaurant.is_vote_banned === 1) {
          res.status(403).json({
            error: restaurant.vote_ban_reason ?? ANTEPLIOGLU_BAN_REASON,
          });
          return;
        }
        voteRepo.vote(userId, restaurantId);
      }

      if (!previousVote) voteRepo.recordParticipation(userId);
      gameBadgeService.evaluateEngagementAchievements(userId);

      const payload = buildPayload();
      publish("votesUpdated", JSON.parse(JSON.stringify(payload)));
      res.json({
        ...payload,
        userVote: customName !== undefined ? null : restaurantId,
        userSuggestion: customName?.trim() ?? null,
      });
    } catch (e) {
      next(e);
    }
  },

  removeVote(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user.id;
      voteRepo.removeVote(userId);
      const payload = buildPayload();
      publish("votesUpdated", JSON.parse(JSON.stringify(payload)));
      res.json({ ...payload, userVote: null, userSuggestion: null });
    } catch (e) {
      next(e);
    }
  },

  resetAllVotes(req: Request, res: Response, next: NextFunction) {
    try {
      voteRepo.resetAllVotes();
      const payload = buildPayload();
      publish("votesUpdated", JSON.parse(JSON.stringify(payload)));
      res.json({ ...payload, userVote: null, userSuggestion: null });
    } catch (e) {
      next(e);
    }
  },
};
