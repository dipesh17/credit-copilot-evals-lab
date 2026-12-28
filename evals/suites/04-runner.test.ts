// Lesson 04: a full run saves results, and one broken case never stops the rest.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCases, saveResults } from "../src/runner.js";

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
const tempDir = () => {
  const d = mkdtempSync(path.join(tmpdir(), "evals-"));
  dirs.push(d);
  return d;
};

describe("runner", () => {
  it("one crash does not stop the run", async () => {
    const cases = [
      { id: "A", input: "x", tags: {} },
      { id: "B", input: "boom", tags: {} },
      { id: "C", input: "y", tags: {} },
    ];
    const results = await runCases(cases, async (c) => {
      if (c.input === "boom") throw new Error("model timed out");
      return [c.id === "A" ? "PASS" : "FAIL", ""];
    });
    expect(results.map((r) => r.verdict)).toEqual(["PASS", "ERROR", "FAIL"]);
    expect(results[1].reason).toContain("model timed out");
  });

  it("saves results plus failed and error files", async () => {
    const dir = tempDir();
    const results = await runCases(
      [
        { id: "A", input: "x", tags: {} },
        { id: "B", input: "y", tags: {} },
      ],
      async (c) => (c.id === "A" ? ["PASS", ""] : ["FAIL", "nope"]),
    );
    saveResults(results, "demo", dir);
    const files = readdirSync(dir);
    expect(files.some((f) => f.startsWith("demo_"))).toBe(true);
    const failed = files.find((f) => f.startsWith("failed_demo_"))!;
    expect(JSON.parse(readFileSync(path.join(dir, failed), "utf8").trim()).caseId).toBe("B");
    expect(files.some((f) => f.startsWith("error_demo_"))).toBe(false);
  });
});
