import type { NextFunction, Request, Response } from "express";
import { challengeService } from "../services/challenge.service.js";

function challengeId(req: Request): number {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw { status: 400, message: "Geçersiz meydan okuma" };
  return id;
}

export const challengeController = {
  list(req: Request, res: Response, next: NextFunction): void {
    try { res.json(challengeService.list(req.user.id)); } catch (error) { next(error); }
  },
  create(req: Request, res: Response, next: NextFunction): void {
    try { res.status(201).json(challengeService.create(req.user.id, req.body ?? {})); } catch (error) { next(error); }
  },
  accept(req: Request, res: Response, next: NextFunction): void {
    try { res.json(challengeService.accept(req.user.id, challengeId(req))); } catch (error) { next(error); }
  },
  decline(req: Request, res: Response, next: NextFunction): void {
    try { res.json(challengeService.decline(req.user.id, challengeId(req))); } catch (error) { next(error); }
  },
  cancel(req: Request, res: Response, next: NextFunction): void {
    try { res.json(challengeService.cancel(req.user.id, challengeId(req))); } catch (error) { next(error); }
  },
  ready(req: Request, res: Response, next: NextFunction): void {
    try { res.json(challengeService.ready(req.user.id, challengeId(req))); } catch (error) { next(error); }
  },
  submitScore(req: Request, res: Response, next: NextFunction): void {
    try { res.json(challengeService.submitScore(req.user.id, challengeId(req), req.body ?? {})); } catch (error) { next(error); }
  },
};
