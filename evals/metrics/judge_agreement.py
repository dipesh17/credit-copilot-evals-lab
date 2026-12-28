# Judge validation against human labels (lesson 26). FAIL is the positive class: we care most about catching failures.
from __future__ import annotations

from collections.abc import Sequence


def confusion(human: Sequence[str], judge: Sequence[str], positive: str = "FAIL") -> dict[str, int]:
    counts = {"tp": 0, "fp": 0, "fn": 0, "tn": 0}
    for h, j in zip(human, judge, strict=True):
        if j == positive and h == positive:
            counts["tp"] += 1
        elif j == positive:
            counts["fp"] += 1
        elif h == positive:
            counts["fn"] += 1
        else:
            counts["tn"] += 1
    return counts


def metrics(counts: dict[str, int]) -> dict[str, float]:
    tp, fp, fn, tn = counts["tp"], counts["fp"], counts["fn"], counts["tn"]
    total = tp + fp + fn + tn
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    accuracy = (tp + tn) / total if total else 0.0
    return {"precision": precision, "recall": recall, "f1": f1, "accuracy": accuracy}


def cohens_kappa(human: Sequence[str], judge: Sequence[str]) -> float:
    n = len(human)
    if n == 0:
        return 0.0
    observed = sum(h == j for h, j in zip(human, judge, strict=True)) / n
    labels = set(human) | set(judge)
    expected = sum((human.count(l) / n) * (judge.count(l) / n) for l in labels)
    return (observed - expected) / (1 - expected) if expected < 1 else 1.0
