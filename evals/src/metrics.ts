// Metrics used by the suites: retrieval (lesson 15), numeric tolerance (lesson 11), judge agreement (lesson 26).

export function precisionAtK(ranked: string[], relevant: Set<string>, k: number): number {
  const top = ranked.slice(0, k);
  return k ? top.filter((d) => relevant.has(d)).length / k : 0;
}

export function recallAtK(ranked: string[], relevant: Set<string>, k: number): number {
  if (!relevant.size) return 0;
  return ranked.slice(0, k).filter((d) => relevant.has(d)).length / relevant.size;
}

export function reciprocalRank(ranked: string[], relevant: Set<string>): number {
  const i = ranked.findIndex((d) => relevant.has(d));
  return i === -1 ? 0 : 1 / (i + 1);
}

export function mrr(runs: Array<[string[], Set<string>]>): number {
  return runs.length ? runs.reduce((sum, [r, rel]) => sum + reciprocalRank(r, rel), 0) / runs.length : 0;
}

export function dcg(ranked: string[], relevant: Set<string>, k: number): number {
  return ranked.slice(0, k).reduce((sum, d, i) => sum + (relevant.has(d) ? 1 / Math.log2(i + 2) : 0), 0);
}

export function ndcg(ranked: string[], relevant: Set<string>, k: number): number {
  const ideal = Math.min(relevant.size, k);
  let idcg = 0;
  for (let i = 1; i <= ideal; i++) idcg += 1 / Math.log2(i + 1);
  return idcg ? dcg(ranked, relevant, k) / idcg : 0;
}

export function withinTolerance(actual: number | undefined, expected: number, absTol = 0.01): boolean {
  return actual !== undefined && Math.abs(actual - expected) <= absTol + 1e-9;
}

export type Label = "PASS" | "FAIL";

export function confusion(human: Label[], judge: Label[]) {
  const counts = { tp: 0, fp: 0, fn: 0, tn: 0 };
  human.forEach((h, i) => {
    const j = judge[i];
    if (j === "FAIL" && h === "FAIL") counts.tp++;
    else if (j === "FAIL") counts.fp++;
    else if (h === "FAIL") counts.fn++;
    else counts.tn++;
  });
  return counts;
}

export function judgeMetrics(c: { tp: number; fp: number; fn: number; tn: number }) {
  const precision = c.tp + c.fp ? c.tp / (c.tp + c.fp) : 0;
  const recall = c.tp + c.fn ? c.tp / (c.tp + c.fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { precision, recall, f1 };
}

export function cohensKappa(human: Label[], judge: Label[]): number {
  const n = human.length;
  if (!n) return 0;
  const observed = human.filter((h, i) => h === judge[i]).length / n;
  const labels: Label[] = ["PASS", "FAIL"];
  const expected = labels.reduce(
    (sum, l) => sum + (human.filter((h) => h === l).length / n) * (judge.filter((j) => j === l).length / n),
    0,
  );
  return expected < 1 ? (observed - expected) / (1 - expected) : 1;
}
