// Lesson 17: error analysis. Group failures by cause so the biggest problem is fixed first.
import { describe, expect, it } from "vitest";
import type { Result } from "../src/verdict.js";

function failureThemes(results: Result[]): Map<string, number> {
  const themes = new Map<string, number>();
  for (const r of results) {
    if (r.verdict === "PASS") continue;
    // Group by the first clause: "expected dispute, got unknown" and "expected dispute, got offers" share a theme.
    const theme = r.reason.split(/[,:]/)[0].trim() || r.verdict;
    themes.set(theme, (themes.get(theme) ?? 0) + 1);
  }
  return themes;
}

describe("error analysis", () => {
  it("ranks the biggest problem first", () => {
    const themes = failureThemes([
      { caseId: "A", verdict: "FAIL", reason: "expected dispute, got unknown", tags: {} },
      { caseId: "B", verdict: "FAIL", reason: "expected dispute, got offers", tags: {} },
      { caseId: "C", verdict: "ERROR", reason: "TimeoutError: model timed out", tags: {} },
      { caseId: "D", verdict: "PASS", reason: "", tags: {} },
    ]);
    expect([...themes.entries()].sort((a, b) => b[1] - a[1])[0][0]).toBe("expected dispute");
    expect([...themes.values()].reduce((a, b) => a + b, 0)).toBe(3);
  });

  it("passing results are not counted", () => {
    expect(failureThemes([{ caseId: "A", verdict: "PASS", reason: "", tags: {} }]).size).toBe(0);
  });
});
