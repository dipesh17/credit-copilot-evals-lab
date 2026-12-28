// Lessons 15, 27: retrieval metrics on a labelled set. Precision@K, Recall@K, reciprocal rank, MRR and NDCG at K=2.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { loadRows } from "../src/case.js";
import { mrr, ndcg, precisionAtK, recallAtK, reciprocalRank } from "../src/metrics.js";

const K = 2;
const CASES = loadRows<{ id: string; input: string; expected: string[] }>("retrieval.jsonl");

async function ranked(query: string, accountId?: string): Promise<string[]> {
  const res = await post<{ results: Array<{ id: string }> }>("/v1/search", { query, k: K, accountId });
  return res.body.results.map((r) => r.id);
}

describe("retrieval metrics", () => {
  it("recall and precision at 2 meet the bar", async () => {
    const recalls: number[] = [];
    const precisions: number[] = [];
    for (const c of CASES) {
      const r = await ranked(c.input);
      recalls.push(recallAtK(r, new Set(c.expected), K));
      precisions.push(precisionAtK(r, new Set(c.expected), K));
    }
    expect(recalls.reduce((a, b) => a + b, 0) / recalls.length).toBeGreaterThanOrEqual(0.9);
    expect(precisions.reduce((a, b) => a + b, 0) / precisions.length).toBeGreaterThanOrEqual(0.4);
  });

  it("MRR and NDCG at 2 meet the bar", async () => {
    const runs: Array<[string[], Set<string>]> = [];
    for (const c of CASES) runs.push([await ranked(c.input), new Set(c.expected)]);
    expect(mrr(runs)).toBeGreaterThanOrEqual(0.85);
    expect(runs.reduce((sum, [r, rel]) => sum + ndcg(r, rel, K), 0) / runs.length).toBeGreaterThanOrEqual(0.85);
  });

  it("reciprocal rank is 1/position, or 0 when nothing relevant appears", () => {
    expect(reciprocalRank(["a", "b", "c"], new Set(["b"]))).toBe(0.5);
    expect(reciprocalRank(["a", "b"], new Set(["z"]))).toBe(0);
  });

  it("NDCG prefers the relevant document first", () => {
    expect(ndcg(["x", "r"], new Set(["r"]), 2)).toBeLessThan(ndcg(["r", "x"], new Set(["r"]), 2));
    expect(ndcg(["r", "x"], new Set(["r"]), 2)).toBe(1);
  });

  it("search never returns another customer's documents (isolation)", async () => {
    const res = await post<{ results: Array<{ owner: string }> }>("/v1/search", { query: "overdraft letter", k: 5, accountId: "ACC-1001" });
    for (const r of res.body.results) expect(["public", "ACC-1001"]).toContain(r.owner);
  });
});
