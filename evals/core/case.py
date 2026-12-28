# Typed eval cases and dataset validation (lessons 05-08).
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

DATASETS = Path(__file__).resolve().parent.parent / "datasets"


@dataclass(frozen=True)
class EvalCase:
    id: str
    input: str
    expected: Any = None
    tags: dict[str, str] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, row: dict[str, Any]) -> "EvalCase":
        if "id" not in row or "input" not in row:
            raise ValueError(f"row needs 'id' and 'input': {row}")
        tags = {k: str(row[k]) for k in ("difficulty", "category", "split") if k in row}
        extra = {k: v for k, v in row.items() if k not in ("id", "input", "expected", "difficulty", "category", "split")}
        return cls(id=str(row["id"]), input=str(row["input"]), expected=row.get("expected", extra or None), tags=tags)


def load_jsonl(name: str) -> list[dict[str, Any]]:
    path = DATASETS / name
    with path.open(encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def load_cases(name: str) -> list[EvalCase]:
    rows = load_jsonl(name)
    validate_rows(rows)
    return [EvalCase.from_dict(r) for r in rows]


def validate_rows(rows: list[dict[str, Any]]) -> None:
    seen: set[str] = set()
    for row in rows:
        if "id" not in row:
            raise ValueError(f"missing id: {row}")
        if row["id"] in seen:
            raise ValueError(f"duplicate id: {row['id']}")
        seen.add(row["id"])
