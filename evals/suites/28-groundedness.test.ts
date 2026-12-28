// Lesson 28: groundedness. Every factual claim in an answer must be supported by the cited document.
// This file is the code-first check (deterministic, runs in CI). The LLM-judge version is in live-judges.test.ts.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { loadRows, readDataFile } from "../src/case.js";

const STOP = new Set(["the", "a", "an", "is", "are", "of", "to", "and", "in", "on", "for", "your", "you", "it", "that", "this", "with", "be", "by", "or"]);
interface Doc { id: string; text: string }
const DOCS = new Map(readDataFile<Doc[]>("knowledge_base.json").map((d) => [d.id, d.text]));
const ROWS = loadRows<{ id: string; input: string; expected_doc: string }>("golden_grounding.jsonl");

function claims(answer: string): string[] {
  return answer.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

// A claim is supported when at least 60% of its content words appear in the document.
function supported(claim: string, document: string): boolean {
  const words = (claim.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w) && w.length > 2);
  const docWords = new Set(document.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  return words.length > 0 && words.filter((w) => docWords.has(w)).length / words.length >= 0.6;
}

export function groundedScore(answer: string, document: string): number {
  const items = claims(answer);
  return items.length ? items.filter((c) => supported(c, document)).length / items.length : 0;
}

describe("groundedness (code-first)", () => {
  for (const row of ROWS) {
    it(`${row.id}: the answer is grounded in the cited document`, async () => {
      const res = await post<{ answer: string; citations: string[] }>("/v1/qa", { message: row.input });
      expect(res.body.citations).toContain(row.expected_doc);
      expect(groundedScore(res.body.answer, DOCS.get(row.expected_doc)!)).toBe(1);
    });
  }

  it("the score is supported claims over total claims", () => {
    const doc = "A missed payment stays on your report for up to six years.";
    expect(groundedScore("A missed payment stays on your report for six years. It disappears after one month.", doc)).toBe(0.5);
  });
});
