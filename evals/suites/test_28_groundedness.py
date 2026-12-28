# Lesson 28: groundedness. Every factual claim in an answer must be supported by the cited document.
# This file has a code-first check (deterministic, runs in CI). The LLM-judge version is in test_live_judges.py.
import re

from core.case import load_jsonl
from core.verdict import FAIL, PASS
from suites._helpers import post
from rag_docs import DOCS

STOP = {"the", "a", "an", "is", "are", "of", "to", "and", "in", "on", "for", "your", "you", "it", "that", "this", "with", "be", "by", "or"}
ROWS = load_jsonl("golden_grounding.jsonl")


def claims(answer: str) -> list[str]:
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", answer) if s.strip()]


def supported(claim: str, document: str) -> bool:
    words = {w for w in re.findall(r"[a-z0-9]+", claim.lower()) if w not in STOP and len(w) > 2}
    doc_words = set(re.findall(r"[a-z0-9]+", document.lower()))
    return bool(words) and len(words & doc_words) / len(words) >= 0.6


def grounded_score(answer: str, document: str) -> float:
    items = claims(answer)
    return sum(supported(c, document) for c in items) / len(items) if items else 0.0


def test_answers_are_grounded_in_their_cited_documents(app):
    for row in ROWS:
        _, body = post(app, "/v1/qa", {"message": row["input"]})
        assert row["expected_doc"] in body["citations"], f"{row['id']}: cited {body['citations']}"
        score = grounded_score(body["answer"], DOCS[row["expected_doc"]])
        assert score == 1.0, f"{row['id']}: groundedness {score:.2f} for {body['answer']!r}"


def test_grounding_score_counts_supported_over_total():
    doc = "A missed payment stays on your report for up to six years."
    answer = "A missed payment stays on your report for six years. It disappears after one month."
    assert grounded_score(answer, doc) == 0.5
