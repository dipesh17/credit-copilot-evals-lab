# Lessons 06-08 and 08b: datasets are valid JSONL, ids are unique, rows match a typed schema.
import pytest
from pydantic import BaseModel, ValidationError

from core.case import load_jsonl, validate_rows

DATASETS = ["intents.jsonl", "retrieval.jsonl", "agent.jsonl", "multiturn.jsonl", "safety.jsonl", "judge_labels.jsonl", "offer_queries.jsonl"]


class IntentRow(BaseModel):
    id: str
    input: str
    expected: str
    difficulty: str
    category: str
    split: str


class RetrievalRow(BaseModel):
    id: str
    input: str
    expected: list[str]


@pytest.mark.parametrize("name", DATASETS)
def test_dataset_rows_are_valid(name):
    rows = load_jsonl(name)
    validate_rows(rows)
    assert rows, f"{name} is empty"


def test_intent_rows_match_typed_schema():
    for row in load_jsonl("intents.jsonl"):
        IntentRow.model_validate({k: v for k, v in row.items() if k != "known_issue"})


def test_retrieval_rows_match_typed_schema():
    for row in load_jsonl("retrieval.jsonl"):
        RetrievalRow.model_validate({"id": row["id"], "input": row["input"], "expected": row["expected"]})


def test_bad_row_is_rejected():
    with pytest.raises(ValidationError):
        IntentRow.model_validate({"id": "X", "input": "hi", "expected": 3, "difficulty": "easy", "category": "c", "split": "dev"})


def test_duplicate_ids_are_rejected():
    with pytest.raises(ValueError, match="duplicate id"):
        validate_rows([{"id": "A", "input": "x"}, {"id": "A", "input": "y"}])
