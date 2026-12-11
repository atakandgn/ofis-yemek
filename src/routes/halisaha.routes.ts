import { Router, type NextFunction, type Request, type Response } from "express";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";
import { haliSahaService } from "../realtime/halisaha/socket.js";

/**
 * Halı Saha REST uçları. Lobi ve maç trafiği Socket.IO üzerinden akar; burada yalnızca
 * meydan okuma penceresinin (ChallengeCenter) davetleri listelemesi/reddetmesi için uçlar var.
 */
const router = Router();
router.use(authMiddleware, requireCompleteProfile);

// GET /api/halisaha/state → bekleyen davetler + kullanıcının hâlâ üyesi olduğu lobi
router.get("/state", (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({
      invites: haliSahaService.listInvites(req.user.id),
      lobbyCode: haliSahaService.currentLobbyCode(req.user.id),
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/halisaha/invites/:id/decline
router.post("/invites/:id/decline", (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Geçersiz davet" });
      return;
    }
    if (!haliSahaService.declineInvite(req.user.id, id)) {
      res.status(404).json({ error: "Davet bulunamadı ya da süresi doldu" });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export default router;
