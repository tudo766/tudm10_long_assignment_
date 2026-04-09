import type { AppSchema } from "../types/table.types.js";
import { readFile } from "node:fs/promises";
import { appSchema } from "../schemas/app-schema.schema.js";

export async function loadSchema(filePath = "schema.json"): Promise<AppSchema> {
  try {
    const raw = await readFile(filePath, "utf-8");
    const parsedJson: unknown = JSON.parse(raw);

    const validated = appSchema.parse(parsedJson);
    return validated as AppSchema;
  } catch (error) {
    throw new Error(`Cannot load schema from ${filePath}: ${String(error)}`);
  }
}