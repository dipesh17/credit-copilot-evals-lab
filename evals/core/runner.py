# Runs cases through a check function, saves JSONL results, and never lets one broken case stop the run (lesson 04).
from __future__ import annotations

import json
import time
from collections.abc import Callable, Iterable
from datetime import datetime, timezone
from pathlib import Path

from .case import EvalCase
from .verdict import ERROR, FAIL, PASS, Result

RESULTS_DIR = Path(__file__).resolve().parent.parent / "results"
CheckFn = Callable[[EvalCase], tuple[str, str, dict]]


def run_cases(cases: Iterable[EvalCase], check: CheckFn) -> list[Result]:
    results: list[Result] = []
    for case in cases:
        started = time.perf_counter()
        try:
            verdict, reason, details = check(case)
        except Exception as exc:  # One broken case should not stop the others.
            verdict, reason, details = ERROR, f"{type(exc).__name__}: {exc}", {}
        details = {**details, "latency_ms": round((time.perf_counter() - started) * 1000, 1)}
        results.append(Result(case.id, verdict, reason, case.tags, details))
    return results


def save_results(results: list[Result], suite: str) -> Path:
    RESULTS_DIR.mkdir(exist_ok=True)
    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = RESULTS_DIR / f"{suite}_{run_id}.jsonl"
    with path.open("w", encoding="utf-8") as handle:
        for result in results:
            handle.write(json.dumps(result.as_dict(), ensure_ascii=False) + "\n")
    # Failures and errors also get their own file, which is handy when triaging (lesson 04).
    for verdict, prefix in ((FAIL, "failed"), (ERROR, "error")):
        subset = [r for r in results if r.verdict == verdict]
        if subset:
            with (RESULTS_DIR / f"{prefix}_{suite}_{run_id}.jsonl").open("w", encoding="utf-8") as handle:
                for result in subset:
                    handle.write(json.dumps(result.as_dict(), ensure_ascii=False) + "\n")
    return path


def pass_rate(results: list[Result]) -> float:
    return sum(r.verdict == PASS for r in results) / len(results) if results else 0.0
