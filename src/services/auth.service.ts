import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { getCollection, replaceCollection } from "./db-json.service.js";
import { HttpError } from "../utils/http-error.js";
import type { LoginInput, RegisterInput } from "../schemas/auth.schema.js";

type UserRow = {
  id: number;
  email: string;
  password: string;
  role: string;
  full_name?: string;
  created_at: string;
  updated_at: string;
};

function getSecret() {
  return process.env["JWT_SECRET"] ?? "dev_secret";
}

export async function register(input: RegisterInput) {
  const users = (await getCollection("users")) as UserRow[];
  const existed = users.find((u) => u.email.toLowerCase() === input.email.toLowerCase());
  if (existed) {
    throw new HttpError(400, "Email already registered");
  }

  const now = new Date().toISOString();
  const id = users.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
  const hashed = await bcrypt.hash(input.password, 10);

  const newUser: UserRow = {
    id,
    email: input.email,
    password: hashed,
    role: "user",
    created_at: now,
    updated_at: now,
  };
  if (input.full_name !== undefined) {
    newUser.full_name = input.full_name;
  }

  await replaceCollection("users", [...users, newUser]);

  return { id: newUser.id, email: newUser.email, role: newUser.role };
}

export async function login(input: LoginInput) {
  const users = (await getCollection("users")) as UserRow[];
  const user = users.find((u) => u.email.toLowerCase() === input.email.toLowerCase());
  if (!user) {
    throw new HttpError(401, "Invalid credentials");
  }

  const ok = await bcrypt.compare(input.password, user.password);
  if (!ok) {
    throw new HttpError(401, "Invalid credentials");
  }

  const token = jwt.sign({ userId: user.id, role: user.role }, getSecret(), { expiresIn: "1d" });
  return { token };
}

