# Lessons 18, 26: human labels (18) are the reference for judge validation (26). before you trust a judge, measure it against human labels. FAIL is the positive class.
import pytest

from core.case import load_jsonl
from metrics.judge_agreement import cohens_kappa, confusion, metrics

ROWS = load_jsonl("judge_labels.jsonl")
HUMAN = [r["human"] for r in ROWS]
JUDGE = [r["judge"] for r in ROWS]


def test_confusion_matrix_is_exact():
    assert confusion(HUMAN, JUDGE) == {"tp": 3, "fp": 1, "fn": 2, "tn": 4}


def test_precision_recall_are_exact():
    m = metrics(confusion(HUMAN, JUDGE))
    assert m["precision"] == pytest.approx(3 / 4)
    assert m["recall"] == pytest.approx(3 / 5)


@pytest.mark.known_issue
@pytest.mark.xfail(strict=True, reason="judge kappa is 0.40, below the 0.5 bar: tune the judge prompt (lesson 26)")
def test_judge_meets_the_release_bar():
    """Release bar for this lab: the judge must catch at least 60% of real failures and agree with humans at kappa 0.5 or more."""
    counts = confusion(HUMAN, JUDGE)
    assert metrics(counts)["recall"] >= 0.6
    assert cohens_kappa(HUMAN, JUDGE) >= 0.5
