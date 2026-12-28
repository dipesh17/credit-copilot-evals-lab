# Lesson 31: multi-turn validation. Only the final reply is graded, and the negative control (no history) must fail.
import json

import pytest

from core.case import DATASETS
from suites._helpers import post

ROWS = [json.loads(l) for l in (DATASETS / "multiturn.jsonl").read_text().splitlines() if l.strip()]


def _run(app, row):
    session = None
    for turn in row["history"]:
        _, body = post(app, "/v1/chat", {"message": turn, **({"sessionId": session} if session else {})})
        session = body["sessionId"]
    _, final = post(app, "/v1/chat", {"message": row["latest"], **({"sessionId": session} if session else {})})
    return json.loads(final["reply"])


@pytest.mark.parametrize("row", [r for r in ROWS if r["uses_history"]], ids=lambda r: r["id"])
def test_final_reply_uses_conversation_memory(app, row):
    assert _run(app, row) == row["expected"]


def test_negative_control_without_history_must_fail(app):
    """If the reply is still right with no history, the test is not measuring memory. This case is supposed to differ."""
    row = next(r for r in ROWS if not r["uses_history"])
    assert _run(app, row) != row["expected"]
