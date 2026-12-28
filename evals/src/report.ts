// Plain-text summaries, grouped by any tag (lessons 09-10).
import type { Result } from "./verdict.js";

function row(label: string, rows: Result[]): string[] {
  const count = (v: string) => rows.filter((r) => r.verdict === v).length;
  const rate = rows.length ? Math.round((count("PASS") / rows.length) * 100) : 0;
  return [label, String(rows.length), String(count("PASS")), String(count("FAIL")), String(count("ERROR")), `${rate}%`];
}

export function summaryTable(results: Result[], groupBy?: string): string {
  const headers = [groupBy ?? "all", "cases", "PASS", "FAIL", "ERROR", "pass rate"];
  let rows: string[][];
  if (!groupBy) {
    rows = [row("all", results)];
  } else {
    const groups = new Map<string, Result[]>();
    for (const r of results) {
      const key = r.tags[groupBy] ?? "untagged";
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    rows = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => row(k, v));
  }
  const all = [headers, ...rows];
  const widths = headers.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  const line = (cells: string[]) => `| ${cells.map((c, i) => c.padEnd(widths[i])).join(" | ")} |`;
  return [line(headers), `|${widths.map((w) => "-".repeat(w + 2)).join("|")}|`, ...rows.map(line)].join("\n");
}
