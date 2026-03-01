import type { Request, Response, NextFunction } from "express";

interface AppError {
  status?: number;
  message?: string;
}

/**
 * Global error handler middleware.
 * Services throw plain objects { status, message } which this catches and
 * converts into proper HTTP responses.
 */
export function errorHandler(
  err: AppError | Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const appErr = err as AppError;
  const status = appErr.status ?? 500;
  const message = appErr.message ?? "Sunucu hatası";

  if (status >= 500) {
    console.error("❌ Uncaught error:", err);
  }

  res.status(status).json({ error: message });
}
