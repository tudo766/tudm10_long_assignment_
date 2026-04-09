import type { Request, Response } from 'express';
import { checkDatabaseHealth } from '../services/health.service.js';

export function getHome(_req: Request, res: Response) {
  res.json({ message: 'Server is running' });
}

export async function getHealth(_req: Request, res: Response) {
  const result = await checkDatabaseHealth();
  const statusCode = result.status === 'ok' ? 200 : 500;
  res.status(statusCode).json(result);
}
