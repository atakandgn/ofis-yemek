import type { Request, Response, NextFunction } from "express";

type ValidationRule = (body: Record<string, unknown>) => string | null;

/**
 * Middleware factory that runs a list of validator functions against req.body.
 * Returns 400 with the first error message found, or calls next() if all pass.
 */
export function validate(...rules: ValidationRule[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    for (const rule of rules) {
      const error = rule(req.body as Record<string, unknown>);
      if (error) {
        res.status(400).json({ error });
        return;
      }
    }
    next();
  };
}

// ── Common reusable rules ─────────────────────────────────────────────────────

export const rules = {
  required(...fields: string[]): ValidationRule {
    return (body) => {
      for (const field of fields) {
        if (!body[field]) return `${field} alanı zorunludur`;
      }
      return null;
    };
  },

  minLength(field: string, min: number): ValidationRule {
    return (body) => {
      const val = body[field];
      if (typeof val === "string" && val.length < min) {
        return `${field} en az ${min} karakter olmalı`;
      }
      return null;
    };
  },

  maxLength(field: string, max: number): ValidationRule {
    return (body) => {
      const val = body[field];
      if (typeof val === "string" && val.length > max) {
        return `${field} en fazla ${max} karakter olabilir`;
      }
      return null;
    };
  },
};
