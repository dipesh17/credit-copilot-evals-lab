// Runs the intent eval through the runner, saves JSONL results, and prints a breakdown by difficulty and category.
// Usage: pnpm evals:report   (the app must be running)
import { post } from "./api.js";
import { loadRows } from "./case.js";
import { summaryTable } from "./report.js";
import { runCases, saveResults } from "./runner.js";
import type { Verdict } from "./verdict.js";

const rows = loadRows<{ id: string; input: string; expected: string; difficulty: string; category: string }>("intents.jsonl");
const cases = rows.map((r) => ({ id: r.id, input: r.input, expected: r.expected, tags: { difficulty: r.difficulty, category: r.category } }));

const results = await runCases(cases, async (c): Promise<[Verdict, string]> => {
  const res = await post<{ intent: string }>("/v1/intent", { message: c.input });
  return res.body.intent === c.expected ? ["PASS", ""] : ["FAIL", `expected ${c.expected}, got ${res.body.intent}`];
});

console.log(summaryTable(results));
console.log("\nBy difficulty:\n" + summaryTable(results, "difficulty"));
console.log("\nBy category:\n" + summaryTable(results, "category"));
console.log(`\nSaved: ${saveResults(results, "intents")}`);
