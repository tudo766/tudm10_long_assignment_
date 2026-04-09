import type { NextFunction, Request, Response } from "express";
import type { z, ZodType } from "zod";

export function validateBody<T extends ZodType>(schema: T) {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => i.message).join(", ");
      res.status(400).json({ error: message });
      return;
    }
    req.body = parsed.data as z.infer<T>;
    next();
  };
}

