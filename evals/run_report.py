# Runs the intent eval through the runner, saves JSONL results, and prints a breakdown by difficulty and category.
# Usage: .venv/bin/python run_report.py   (the app must be running; see README)
from __future__ import annotations

import os

import httpx

from core import report, runner
from core.case import load_cases
from core.client import APP_URL
from core.verdict import PASS, Result

from suites._helpers import post


def check(client: httpx.Client, case):
    _, body = post(client, "/v1/intent", {"message": case.input})
    if body.get("intent") == case.expected:
        return PASS, "", {"got": body["intent"]}
    return "FAIL", f"expected {case.expected}, got {body.get('intent')}", {"got": body.get("intent")}


def main() -> None:
    cases = load_cases("intents.jsonl")
    with httpx.Client(base_url=os.environ.get("APP_URL", APP_URL), timeout=30) as client:
        results: list[Result] = runner.run_cases(cases, lambda c: check(client, c))
    path = runner.save_results(results, "intents")
    print(report.summary_table(results))
    print()
    print(report.summary_table(results, group_by="difficulty"))
    print()
    print(report.summary_table(results, group_by="category"))
    print(f"\nSaved: {path}")


if __name__ == "__main__":
    main()
