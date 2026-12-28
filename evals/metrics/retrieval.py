# Retrieval and ranking metrics (lesson 15 and lesson 27). Binary relevance: a doc is relevant or it is not.
from __future__ import annotations

import math
from collections.abc import Sequence


def precision_at_k(ranked: Sequence[str], relevant: set[str], k: int) -> float:
    top = ranked[:k]
    return sum(d in relevant for d in top) / k if k else 0.0


def recall_at_k(ranked: Sequence[str], relevant: set[str], k: int) -> float:
    if not relevant:
        return 0.0
    return sum(d in relevant for d in ranked[:k]) / len(relevant)


def reciprocal_rank(ranked: Sequence[str], relevant: set[str]) -> float:
    for i, doc in enumerate(ranked, start=1):
        if doc in relevant:
            return 1 / i
    return 0.0


def mrr(runs: Sequence[tuple[Sequence[str], set[str]]]) -> float:
    return sum(reciprocal_rank(r, rel) for r, rel in runs) / len(runs) if runs else 0.0


def dcg(ranked: Sequence[str], relevant: set[str], k: int) -> float:
    return sum((1 if doc in relevant else 0) / math.log2(i + 1) for i, doc in enumerate(ranked[:k], start=1))


def ndcg(ranked: Sequence[str], relevant: set[str], k: int) -> float:
    ideal_hits = min(len(relevant), k)
    idcg = sum(1 / math.log2(i + 1) for i in range(1, ideal_hits + 1))
    return dcg(ranked, relevant, k) / idcg if idcg else 0.0
