// Verdicts shared by every suite. ERROR means the eval could not decide (crash, bad output), which is different from FAIL.
export type Verdict = "PASS" | "FAIL" | "ERROR";

export interface Result {
  caseId: string;
  verdict: Verdict;
  reason: string;
  tags: Record<string, string>;
  latencyMs?: number;
}

// Each check is [verdict, reason]. PASS only if every check passes. ERROR beats FAIL.
export function combine(checks: Array<[Verdict, string]>): [Verdict, string] {
  const reasons = checks.filter(([v]) => v !== "PASS").map(([, r]) => r);
  if (checks.some(([v]) => v === "ERROR")) return ["ERROR", reasons.join("; ")];
  if (reasons.length) return ["FAIL", reasons.join("; ")];
  return ["PASS", ""];
}
