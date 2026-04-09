import { readFile, writeFile } from "node:fs/promises";
import { HttpError } from "../utils/http-error.js";

export type JsonRecord = Record<string, unknown>;
export type JsonCollection = JsonRecord[];
export type JsonDatabase = Record<string, JsonCollection>;

const DEFAULT_DB_PATH = "db.json";

export async function readJsonDb(filePath = DEFAULT_DB_PATH): Promise<JsonDatabase> {
  try {
    const raw = await readFile(filePath, "utf-8");
    const parsed: unknown = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("db.json root must be an object");
    }

    for (const [key, value] of Object.entries(parsed)) {
      if (!Array.isArray(value)) {
        throw new Error(`Collection "${key}" must be an array`);
      }
    }

    return parsed as JsonDatabase;
  } catch (error) {
    throw new Error(`Cannot read db json from ${filePath}: ${String(error)}`);
  }
}

export async function writeJsonDb(
  data: JsonDatabase,
  filePath = DEFAULT_DB_PATH,
): Promise<void> {
  const content = JSON.stringify(data, null, 2);
  await writeFile(filePath, content, "utf-8");
}

export async function getCollection(
  resource: string,
  filePath = DEFAULT_DB_PATH,
): Promise<JsonCollection> {
  const db = await readJsonDb(filePath);
  const collection = db[resource];

  if (!collection) {
    throw new HttpError(404, `Resource "${resource}" not found in db.json`);
  }

  return collection;
}

export async function replaceCollection(
  resource: string,
  nextCollection: JsonCollection,
  filePath = DEFAULT_DB_PATH,
): Promise<void> {
  const db = await readJsonDb(filePath);
  if (!db[resource]) {
    throw new HttpError(404, `Resource "${resource}" not found in db.json`);
  }
  db[resource] = nextCollection;
  await writeJsonDb(db, filePath);
}
