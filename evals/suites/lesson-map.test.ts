// Every lesson 01-32 must be named in a suite header. The header line is the contract: "// Lessons 01-03 (...), 05-07 (...)".
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SUITES = path.dirname(fileURLToPath(import.meta.url));
const NUMBER = /\b(\d{2})(?:-(\d{2}))?\b/g;

function headerLessons(file: string): Set<string> {
  const covered = new Set<string>();
  for (const line of readFileSync(path.join(SUITES, file), "utf8").split("\n").slice(0, 4)) {
    if (!line.includes("Lesson")) continue;
    for (const [, lo, hi] of line.matchAll(NUMBER)) {
      for (let n = Number(lo); n <= Number(hi ?? lo); n++) covered.add(String(n).padStart(2, "0"));
    }
  }
  return covered;
}

describe("lesson coverage", () => {
  it("every lesson 01-32 has a suite", () => {
    const covered = new Set<string>();
    for (const f of readdirSync(SUITES).filter((f) => f.endsWith(".test.ts"))) headerLessons(f).forEach((n) => covered.add(n));
    const missing = Array.from({ length: 32 }, (_, i) => String(i + 1).padStart(2, "0")).filter((n) => !covered.has(n));
    expect(missing).toEqual([]);
  });
});
