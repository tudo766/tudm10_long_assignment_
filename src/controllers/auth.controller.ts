import type { Request, Response } from "express";
import { login, register } from "../services/auth.service.js";

export async function registerHandler(req: Request, res: Response) {
  const user = await register(req.body);
  res.status(201).json(user);
}

export async function loginHandler(req: Request, res: Response) {
  const result = await login(req.body);
  res.json(result);
}

