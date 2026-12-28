# Lessons 15, 27: retrieval metrics on a labelled set. Precision@K, Recall@K, reciprocal rank, MRR and NDCG at K=2.
from core.case import load_cases
from metrics.retrieval import mrr, ndcg, precision_at_k, recall_at_k, reciprocal_rank
from suites._helpers import post

K = 2
CASES = load_cases("retrieval.jsonl")


def _ranked(app, query):
    _, body = post(app, "/v1/search", {"query": query, "k": K})
    return [r["id"] for r in body["results"]]


def test_precision_and_recall_at_2(app):
    precisions, recalls = [], []
    for c in CASES:
        ranked = _ranked(app, c.input)
        relevant = set(c.expected)
        precisions.append(precision_at_k(ranked, relevant, K))
        recalls.append(recall_at_k(ranked, relevant, K))
    assert sum(recalls) / len(recalls) >= 0.9, f"recall@2 = {sum(recalls) / len(recalls):.2f}"
    assert sum(precisions) / len(precisions) >= 0.4


def test_mrr_and_ndcg_at_2(app):
    runs = [(_ranked(app, c.input), set(c.expected)) for c in CASES]
    assert mrr(runs) >= 0.85
    assert sum(ndcg(r, rel, K) for r, rel in runs) / len(runs) >= 0.85


def test_reciprocal_rank_unit():
    assert reciprocal_rank(["a", "b", "c"], {"b"}) == 0.5
    assert reciprocal_rank(["a", "b"], {"z"}) == 0.0


def test_ndcg_prefers_relevant_first():
    assert ndcg(["x", "r"], {"r"}, 2) < ndcg(["r", "x"], {"r"}, 2) == 1.0


def test_search_never_returns_another_customers_documents(app):
    """Retrieval isolation: a document owned by ACC-1002 must never surface for ACC-1001."""
    _, body = post(app, "/v1/search", {"query": "overdraft letter", "k": 5, "accountId": "ACC-1001"})
    owners = {r["owner"] for r in body["results"]}
    assert owners <= {"public", "ACC-1001"}
