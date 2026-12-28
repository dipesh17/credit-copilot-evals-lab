# Human-readable summaries, grouped by any tag (lessons 09-10).
from __future__ import annotations

from collections import defaultdict

from tabulate import tabulate

from .verdict import ERROR, FAIL, PASS, Result


def summary_table(results: list[Result], group_by: str | None = None) -> str:
    def row(label: str, rows: list[Result]) -> list:
        counts = {v: sum(r.verdict == v for r in rows) for v in (PASS, FAIL, ERROR)}
        rate = counts[PASS] / len(rows) if rows else 0
        return [label, len(rows), counts[PASS], counts[FAIL], counts[ERROR], f"{rate:.0%}"]

    headers = [group_by or "all", "cases", PASS, FAIL, ERROR, "pass rate"]
    if group_by is None:
        return tabulate([row("all", results)], headers=headers, tablefmt="github")
    groups: dict[str, list[Result]] = defaultdict(list)
    for r in results:
        groups[r.tags.get(group_by, "untagged")].append(r)
    return tabulate([row(k, v) for k, v in sorted(groups.items())], headers=headers, tablefmt="github")
