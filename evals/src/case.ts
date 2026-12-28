// Dataset loading and validation (lessons 05-08). Datasets are JSONL, so any language can read them.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DATASETS = path.resolve(HERE, "../datasets");
export const DATA_DIR = path.resolve(HERE, "../../data");

export function validateRows(rows: Array<{ id?: unknown }>): void {
  const seen = new Set<string>();
  for (const row of rows) {
    if (row.id === undefined) throw new Error(`missing id: ${JSON.stringify(row)}`);
    const id = String(row.id);
    if (seen.has(id)) throw new Error(`duplicate id: ${id}`);
    seen.add(id);
  }
}

export function loadRows<T extends Record<string, any> = Record<string, any>>(name: string): T[] {
  const rows = readFileSync(path.join(DATASETS, name), "utf8")
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as T);
  validateRows(rows);
  return rows;
}

export function readDataFile<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(DATA_DIR, name), "utf8")) as T;
}
