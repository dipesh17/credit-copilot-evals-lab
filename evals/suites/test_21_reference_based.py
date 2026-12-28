# Lesson 21: reference-based evaluation. The answer is compared with a trusted reference text, not judged in the abstract.
# Here the reference is the cited knowledge-base document. Lexical F1 is a cheap first pass; the judge version is in test_live_judges.py.
import pytest

from core.case import load_jsonl
from rag_docs import DOCS
from suites._helpers import post

ROWS = load_jsonl("golden_grounding.jsonl")


def _tokens(text: str) -> set[str]:
    import re
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def token_f1(answer: str, reference: str) -> float:
    a, r = _tokens(answer), _tokens(reference)
    overlap = len(a & r)
    if not overlap:
        return 0.0
    precision, recall = overlap / len(a), overlap / len(r)
    return 2 * precision * recall / (precision + recall)


@pytest.mark.parametrize("row", ROWS, ids=[r["id"] for r in ROWS])
def test_answer_overlaps_its_reference(app, row):
    _, body = post(app, "/v1/qa", {"message": row["input"]})
    score = token_f1(body["answer"], DOCS[row["expected_doc"]])
    assert score >= 0.5, f"{row['id']}: reference F1 {score:.2f} for {body['answer']!r}"


def test_f1_is_zero_for_unrelated_text():
    assert token_f1("zebra spaceship", DOCS["DOC002"]) == 0.0
