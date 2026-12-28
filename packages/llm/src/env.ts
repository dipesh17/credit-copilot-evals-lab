// Loads the repo-root .env, the way llm_adapter.py does with dotenv_values. Variables already set in the shell win.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_ENV = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../.env");

export function loadDotEnv(file = ROOT_ENV): void {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key] === undefined) process.env[key] = raw.replace(/^["']|["']$/g, "");
  }
}
