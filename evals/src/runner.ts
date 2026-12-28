// Runs cases through a check, saves JSONL results, and never lets one broken case stop the run (lesson 04).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Verdict, Result } from "./verdict.js";

export const RESULTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../results");

export interface EvalCase {
  id: string;
  input: string;
  tags: Record<string, string>;
}

export type Check<C extends EvalCase> = (c: C) => Promise<[Verdict, string]>;

export async function runCases<C extends EvalCase>(cases: C[], check: Check<C>): Promise<Result[]> {
  const results: Result[] = [];
  for (const c of cases) {
    const started = performance.now();
    let verdict: Verdict;
    let reason: string;
    try {
      [verdict, reason] = await check(c);
    } catch (err) {
      verdict = "ERROR";
      reason = `${(err as Error).name}: ${(err as Error).message}`;
    }
    results.push({ caseId: c.id, verdict, reason, tags: c.tags, latencyMs: Math.round(performance.now() - started) });
  }
  return results;
}

export function saveResults(results: Result[], suite: string, dir = RESULTS_DIR): string {
  mkdirSync(dir, { recursive: true });
  const runId = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const write = (file: string, rows: Result[]) =>
    writeFileSync(path.join(dir, file), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");

  const file = path.join(dir, `${suite}_${runId}.jsonl`);
  write(path.basename(file), results);
  // Failures and errors also get their own files, which are handy when triaging (lesson 04).
  const failed = results.filter((r) => r.verdict === "FAIL");
  const errored = results.filter((r) => r.verdict === "ERROR");
  if (failed.length) write(`failed_${suite}_${runId}.jsonl`, failed);
  if (errored.length) write(`error_${suite}_${runId}.jsonl`, errored);
  return file;
}
