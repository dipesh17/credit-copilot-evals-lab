# Lesson 17: error analysis. Group failures by cause so the biggest problem is fixed first.
import re
from collections import Counter

from core.verdict import ERROR, FAIL, PASS, Result


def failure_themes(results: list[Result]) -> Counter:
    themes = Counter()
    for r in results:
        if r.verdict == PASS:
            continue
        # Group by the first clause: "expected dispute, got unknown" and "expected dispute, got offers" share a theme.
        themes[re.split(r"[,:]", r.reason)[0].strip() or r.verdict] += 1
    return themes


def test_themes_rank_the_biggest_problem_first():
    results = [
        Result("A", FAIL, "expected dispute, got unknown"),
        Result("B", FAIL, "expected dispute, got offers"),
        Result("C", ERROR, "TimeoutError: model timed out"),
        Result("D", PASS),
    ]
    themes = failure_themes(results)
    assert themes.most_common(1)[0][0] == "expected dispute"
    assert sum(themes.values()) == 3


def test_passing_results_are_not_counted():
    assert failure_themes([Result("A", PASS), Result("B", PASS)]) == Counter()
