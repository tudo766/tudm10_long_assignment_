import type { NextFunction, Request, Response } from "express";

type Bucket = {
  count: number;
  resetAt: number;
};

const LIMIT = 100;
const WINDOW_MS = 60_000;
const store = new Map<string, Bucket>();

export function rateLimit(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const current = store.get(ip);

  if (!current || now >= current.resetAt) {
    const bucket: Bucket = { count: 1, resetAt: now + WINDOW_MS };
    store.set(ip, bucket);
    res.setHeader("X-RateLimit-Limit", String(LIMIT));
    res.setHeader("X-RateLimit-Remaining", String(LIMIT - bucket.count));
    next();
    return;
  }

  if (current.count >= LIMIT) {
    res.setHeader("X-RateLimit-Limit", String(LIMIT));
    res.setHeader("X-RateLimit-Remaining", "0");
    res.status(429).json({ error: "Too Many Requests" });
    return;
  }

  current.count += 1;
  res.setHeader("X-RateLimit-Limit", String(LIMIT));
  res.setHeader("X-RateLimit-Remaining", String(LIMIT - current.count));
  next();
}

