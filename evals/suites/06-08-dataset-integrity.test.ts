// Lessons 06-08 and 08b: datasets are valid JSONL, ids are unique, rows match a typed schema.
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { DATASETS, loadRows, validateRows } from "../src/case.js";

const IntentRow = z.object({
  id: z.string(),
  input: z.string(),
  expected: z.string(),
  difficulty: z.enum(["easy", "medium", "hard"]),
  category: z.string(),
  split: z.enum(["dev", "held_out"]),
  known_issue: z.string().optional(),
});
const RetrievalRow = z.object({ id: z.string(), input: z.string(), expected: z.array(z.string()) });

describe("dataset integrity", () => {
  for (const file of readdirSync(DATASETS).filter((f) => f.endsWith(".jsonl"))) {
    it(`${file} has valid, unique rows`, () => {
      const rows = loadRows(file);
      expect(rows.length).toBeGreaterThan(0);
      validateRows(rows);
    });
  }

  it("intent rows match the typed schema", () => {
    for (const row of loadRows("intents.jsonl")) IntentRow.parse(row);
  });

  it("retrieval rows match the typed schema", () => {
    for (const row of loadRows("retrieval.jsonl")) RetrievalRow.parse(row);
  });

  it("a malformed row is rejected", () => {
    expect(() => IntentRow.parse({ id: "X", input: "hi", expected: 3, difficulty: "easy", category: "c", split: "dev" })).toThrow();
  });

  it("duplicate ids are rejected", () => {
    expect(() => validateRows([{ id: "A" }, { id: "A" }])).toThrow(/duplicate id/);
  });
});
