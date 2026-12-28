// Lesson 09: profile dataset coverage. Every category we claim to test must actually be present.
import { describe, expect, it } from "vitest";
import { loadRows } from "../src/case.js";

const ROWS = loadRows<{ category: string; difficulty: string }>("intents.jsonl");
const count = (key: "category" | "difficulty") =>
  ROWS.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r[key]]: (acc[r[key]] ?? 0) + 1 }), {});

describe("dataset coverage", () => {
  it("covers every intent category we claim", () => {
    const required = ["happy_path", "paraphrase", "noisy_input", "cross_intent", "out_of_scope", "prompt_injection"];
    const counts = count("category");
    expect(required.filter((c) => !counts[c])).toEqual([]);
  });

  it("each category has at least two cases", () => {
    const thin = Object.entries(count("category")).filter(([, n]) => n < 2);
    expect(thin).toEqual([]);
  });

  it("the difficulty mix is not all easy", () => {
    const counts = count("difficulty");
    expect(counts.hard).toBeGreaterThanOrEqual(3);
    expect(counts.medium).toBeGreaterThanOrEqual(3);
  });
});
