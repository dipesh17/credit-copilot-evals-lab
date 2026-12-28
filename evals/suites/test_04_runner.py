# Lesson 04: a full run saves results, and one broken case never stops the rest.
import json

from core import runner
from core.case import EvalCase
from core.verdict import ERROR, FAIL, PASS


def test_one_crash_does_not_stop_the_run(monkeypatch, tmp_path):
    monkeypatch.setattr(runner, "RESULTS_DIR", tmp_path)
    cases = [EvalCase("A", "x"), EvalCase("B", "boom"), EvalCase("C", "y")]

    def check(case):
        if case.input == "boom":
            raise RuntimeError("model timed out")
        return (PASS if case.id == "A" else FAIL), "", {}

    results = runner.run_cases(cases, check)
    assert [r.verdict for r in results] == [PASS, ERROR, FAIL]
    assert "model timed out" in results[1].reason


def test_results_and_failure_files_are_written(monkeypatch, tmp_path):
    monkeypatch.setattr(runner, "RESULTS_DIR", tmp_path)
    results = runner.run_cases([EvalCase("A", "x"), EvalCase("B", "y")], lambda c: (PASS if c.id == "A" else FAIL, "nope", {}))
    path = runner.save_results(results, "demo")
    assert len(path.read_text().splitlines()) == 2
    failed = next(tmp_path.glob("failed_demo_*.jsonl"))
    assert json.loads(failed.read_text())["case_id"] == "B"
    assert not list(tmp_path.glob("error_demo_*.jsonl"))
