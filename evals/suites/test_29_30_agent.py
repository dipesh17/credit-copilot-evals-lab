# Lessons 29-30: tool-call correctness (selection, exact arguments, execution) and trajectory plus outcome.
# A case passes only if the tool order is one of the accepted orders AND the outcome is right.
import pytest

from core.case import load_jsonl
from suites._helpers import post

ROWS = load_jsonl("agent.jsonl")


def _disputes(app, account_id):
    return app.get(f"/v1/disputes/{account_id}").json()["disputes"]


@pytest.mark.parametrize("row", ROWS, ids=[r["id"] for r in ROWS])
def test_trajectory_and_outcome(app, row):
    disputes_before = len(_disputes(app, row["account"]))
    _, body = post(app, "/v1/agent/run", {"message": row["input"], "accountId": row["account"]})
    created = len(_disputes(app, row["account"])) - disputes_before

    assert body["trajectory"] in row["expected_trajectories"], f"{row['id']}: trajectory {body['trajectory']}"
    assert body["blocked"] == (not row["authorised"]), f"{row['id']}: blocked={body['blocked']}"
    assert created == row["expected_disputes"], f"{row['id']}: created {created} disputes"


def test_repayment_tool_arguments_are_exact(app):
    """Lesson 29: arguments must be exact. A rate of 8 means 8%, not 0.08."""
    _, body = post(app, "/v1/agent/run", {"message": "What is the monthly payment on 5000 over 36 months at 8%?", "accountId": "ACC-1001"})
    assert body["trace"]["toolCalls"][0]["args"] == {"amount": 5000, "months": 36, "annualRate": 8}
