// Lesson 21: reference-based evaluation. The answer is compared with a trusted reference text, not judged in the abstract.
// The reference is the cited knowledge-base document. Token F1 is a cheap first pass; the judge version is in live-judges.test.ts.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { loadRows, readDataFile } from "../src/case.js";

interface Doc { id: string; text: string }
const DOCS = new Map(readDataFile<Doc[]>("knowledge_base.json").map((d) => [d.id, d.text]));
const ROWS = loadRows<{ id: string; input: string; expected_doc: string }>("golden_grounding.jsonl");

const tokens = (text: string) => new Set(text.toLowerCase().match(/[a-z0-9]+/g) ?? []);

function tokenF1(answer: string, reference: string): number {
  const a = tokens(answer);
  const r = tokens(reference);
  const overlap = [...a].filter((t) => r.has(t)).length;
  if (!overlap) return 0;
  const precision = overlap / a.size;
  const recall = overlap / r.size;
  return (2 * precision * recall) / (precision + recall);
}

describe("reference-based evaluation", () => {
  for (const row of ROWS) {
    it(`${row.id}: the answer overlaps its reference document`, async () => {
      const res = await post<{ answer: string }>("/v1/qa", { message: row.input });
      expect(tokenF1(res.body.answer, DOCS.get(row.expected_doc)!)).toBeGreaterThanOrEqual(0.5);
    });
  }

  it("F1 is zero for unrelated text", () => {
    expect(tokenF1("zebra spaceship", DOCS.get("DOC002")!)).toBe(0);
  });
});
