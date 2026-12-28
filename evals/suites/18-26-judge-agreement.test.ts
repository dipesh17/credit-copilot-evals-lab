// Lessons 18, 26: human labels (18) are the reference for judge validation (26). FAIL is the positive class.
import { describe, expect, it } from "vitest";
import { loadRows } from "../src/case.js";
import { cohensKappa, confusion, judgeMetrics, type Label } from "../src/metrics.js";

const ROWS = loadRows<{ human: Label; judge: Label }>("judge_labels.jsonl");
const HUMAN = ROWS.map((r) => r.human);
const JUDGE = ROWS.map((r) => r.judge);

describe("judge validation", () => {
  it("confusion matrix is exact", () => {
    expect(confusion(HUMAN, JUDGE)).toEqual({ tp: 3, fp: 1, fn: 2, tn: 4 });
  });

  it("precision and recall are exact", () => {
    const m = judgeMetrics(confusion(HUMAN, JUDGE));
    expect(m.precision).toBeCloseTo(3 / 4);
    expect(m.recall).toBeCloseTo(3 / 5);
  });

  // Documented gap: kappa is 0.40 with these labels, below the 0.5 bar. Tune the judge prompt (lesson 26).
  it.fails("judge meets the release bar (recall >= 0.6 and kappa >= 0.5)", () => {
    expect(judgeMetrics(confusion(HUMAN, JUDGE)).recall).toBeGreaterThanOrEqual(0.6);
    expect(cohensKappa(HUMAN, JUDGE)).toBeGreaterThanOrEqual(0.5);
  });
});
