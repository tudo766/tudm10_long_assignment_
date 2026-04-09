import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { readFile, writeFile } from "node:fs/promises";
import app from "../../src/app.js";

const DB_PATH = "db.json";

const baseDb = {
  users: [
    {
      id: 1,
      email: "admin@example.com",
      password: "$2b$10$mXqHSUZn.McpPWMZFXK39uGkVh/PPJJ9ZWNSSpUnuui3Oo9zlgFD6",
      role: "admin",
      full_name: "System Admin",
      created_at: "2026-04-07T09:00:00.000Z",
      updated_at: "2026-04-07T09:00:00.000Z",
    },
    {
      id: 2,
      email: "user1@example.com",
      password: "$2b$10$QPRnLW1k510zipUlVkJ8due3Dcq7YWTBdM5jDR8L3E62rxPJHh9u2",
      role: "user",
      full_name: "Nguyen Van A",
      created_at: "2026-04-07T09:05:00.000Z",
      updated_at: "2026-04-07T09:05:00.000Z",
    },
  ],
  albums: [
    {
      id: 1,
      user_id: 1,
      title: "Backend Notes",
      description: "Design and architecture notes",
      created_at: "2026-04-07T09:10:00.000Z",
      updated_at: "2026-04-07T09:10:00.000Z",
    },
    {
      id: 2,
      user_id: 2,
      title: "My Learning Journey",
      description: "Daily progress",
      created_at: "2026-04-07T09:12:00.000Z",
      updated_at: "2026-04-07T09:12:00.000Z",
    },
  ],
  posts: [
    {
      id: 1,
      user_id: 1,
      album_id: 1,
      title: "Set up Express + TypeScript",
      content: "Initialized server and health endpoint",
      published: true,
      created_at: "2026-04-07T09:20:00.000Z",
      updated_at: "2026-04-07T09:20:00.000Z",
    },
    {
      id: 2,
      user_id: 2,
      album_id: 2,
      title: "Learning Prisma",
      content: "Explored Prisma adapter and config",
      published: false,
      created_at: "2026-04-07T09:22:00.000Z",
      updated_at: "2026-04-07T09:22:00.000Z",
    },
    {
      id: 3,
      user_id: 2,
      album_id: null,
      title: "No Album Post",
      content: "A post without album relation",
      published: false,
      created_at: "2026-04-07T09:25:00.000Z",
      updated_at: "2026-04-07T09:25:00.000Z",
    },
  ],
};

let originalDb = "";

beforeAll(async () => {
  originalDb = await readFile(DB_PATH, "utf-8");
  await writeFile(DB_PATH, `${JSON.stringify(baseDb, null, 2)}\n`, "utf-8");
});

afterAll(async () => {
  await writeFile(DB_PATH, originalDb, "utf-8");
});

describe("Dynamic API", () => {
  it("GET /users returns list", async () => {
    const res = await request(app).get("/users");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.headers["x-total-count"]).toBe("2");
  });

  it("GET /users with fields and pagination", async () => {
    const res = await request(app).get("/users?_fields=id,email&_page=1&_limit=1");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 1, email: "admin@example.com" }]);
    expect(res.headers["x-total-count"]).toBe("2");
  });

  it("GET /posts supports q search", async () => {
    const res = await request(app).get("/posts?q=prisma");
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
  });

  it("GET unknown resource returns 404", async () => {
    const res = await request(app).get("/unknown");
    expect(res.status).toBe(404);
  });

  it("POST /auth/login returns token with valid credentials", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: "admin@example.com", password: "admin123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf("string");
  });

  it("POST /auth/login invalid password returns 401", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: "admin@example.com", password: "wrong" });
    expect(res.status).toBe(401);
  });

  it("POST /posts without token returns 401", async () => {
    const res = await request(app).post("/posts").send({ user_id: 1, title: "A" });
    expect(res.status).toBe(401);
  });

  it("POST /posts with user token returns 201", async () => {
    const login = await request(app)
      .post("/auth/login")
      .send({ email: "user1@example.com", password: "user123" });
    const token = login.body.token as string;
    const res = await request(app)
      .post("/posts")
      .set("Authorization", `Bearer ${token}`)
      .send({ user_id: 2, title: "Created by user", content: "ok", published: false });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeTypeOf("number");
  });

  it("DELETE /posts/:id with user token returns 403", async () => {
    const login = await request(app)
      .post("/auth/login")
      .send({ email: "user1@example.com", password: "user123" });
    const token = login.body.token as string;
    const res = await request(app).delete("/posts/1").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it("DELETE /posts/:id with admin token returns 204", async () => {
    const login = await request(app)
      .post("/auth/login")
      .send({ email: "admin@example.com", password: "admin123" });
    const token = login.body.token as string;
    const res = await request(app).delete("/posts/1").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(204);
  });

  it("PUT /posts/:id requires full required payload", async () => {
    const login = await request(app)
      .post("/auth/login")
      .send({ email: "admin@example.com", password: "admin123" });
    const token = login.body.token as string;
    const res = await request(app)
      .put("/posts/2")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "missing user_id" });
    expect(res.status).toBe(400);
  });
});

