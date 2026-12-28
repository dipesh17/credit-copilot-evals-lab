// Lessons 01-03 (exact match), 05-07 (datasets and typed cases), 10 (breakdown by difficulty and category), 19 (dev split).
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { loadRows } from "../src/case.js";
import { caseTest } from "./helpers.js";

const ROWS = loadRows<{ id: string; input: string; expected: string; split: string; known_issue?: string }>("intents.jsonl");

async function classify(message: string): Promise<string> {
  const res = await post<{ intent: string }>("/v1/intent", { message });
  return res.body.intent;
}

describe("intent exact match", () => {
  for (const row of ROWS) {
    caseTest(row)(`${row.id}: ${row.input}`, async () => {
      expect(await classify(row.input)).toBe(row.expected);
    });
  }

  it("dev split meets the threshold (lesson 19: tune on dev only)", async () => {
    const dev = ROWS.filter((r) => r.split === "dev" && r.known_issue !== "true");
    let passed = 0;
    for (const row of dev) if ((await classify(row.input)) === row.expected) passed++;
    expect(passed / dev.length).toBeGreaterThanOrEqual(0.95);
  });
});
