import { exec } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(exec);

type DbMode = "normal" | "reset";

async function run(command: string) {
  await execAsync(command, { windowsHide: true });
}

export async function bootstrapDatabase(): Promise<void> {
  const rawMode = (process.env["DB_MODE"] ?? "normal").toLowerCase();
  const mode: DbMode = rawMode === "reset" ? "reset" : "normal";

  if (mode === "reset") {
    console.log("DB_MODE=reset -> resetting database schema");
    await run("npx prisma db push --force-reset");
  } else {
    console.log("DB_MODE=normal -> syncing schema without reset");
    await run("npx prisma db push");
  }

  await run("npx prisma generate");
  console.log("Database bootstrap completed");
}
