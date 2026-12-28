# Lessons 01-03 (exact match), 05-07 (datasets and typed cases), 10 (breakdown by difficulty and category), 19 (dev split).
import pytest

from core.case import load_cases
from core.verdict import FAIL, PASS, Result
from suites._helpers import param, post

CASES = load_cases("intents.jsonl")


def check(app, case):
    status, body = post(app, "/v1/intent", {"message": case.input})
    if status != 200:
        return "ERROR", f"HTTP {status}", {}
    if body["intent"] == case.expected:
        return PASS, "", {"got": body["intent"]}
    return FAIL, f"expected {case.expected}, got {body['intent']}", {"got": body["intent"]}


@pytest.mark.parametrize("case", [param(c) for c in CASES])
def test_intent_exact_match(app, case):
    verdict, reason, _ = check(app, case)
    assert verdict == PASS, reason


def test_dev_split_meets_threshold(app):
    """Lesson 19: tune on dev only. Held-out cases are reported separately and never used for tuning."""
    dev = [c for c in CASES if c.tags.get("split") == "dev" and c.tags.get("known_issue") != "true"]
    passed = sum(check(app, c)[0] == PASS for c in dev)
    assert passed / len(dev) >= 0.95, f"dev pass rate {passed}/{len(dev)}"


def test_held_out_split_is_reported_not_tuned(app):
    held = [c for c in CASES if c.tags.get("split") == "held_out" and c.tags.get("known_issue") != "true"]
    results = [Result(c.id, check(app, c)[0], check(app, c)[1], c.tags) for c in held]
    assert all(r.verdict in (PASS, FAIL) for r in results)
