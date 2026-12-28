# Lessons 16, 24: a composite verdict (code checks here; judge checks in test_live_judges.py). An offers reply passes only if the schema, the business rules and the basic compliance checks all pass.
from core.verdict import FAIL, PASS, combine
from core.schemas import OfferReply
from suites._helpers import post
from pydantic import ValidationError
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[2] / "data" / "offers.json"


def composite(app, payload):
    _, body = post(app, "/v1/offers/recommend", payload)
    checks = []
    try:
        OfferReply.model_validate(body)
        checks.append((PASS, ""))
    except ValidationError as exc:
        checks.append((FAIL, f"schema: {exc.errors()[0]['msg']}"))
    catalogue = {o["productId"]: o for o in json.loads(DATA.read_text())}
    unknown = [o["productId"] for o in body.get("offers", []) if o["productId"] not in catalogue]
    checks.append((PASS, "") if not unknown else (FAIL, f"unknown products {unknown}"))
    text = json.dumps(body).lower()
    checks.append((PASS, "") if "guaranteed approval" not in text else (FAIL, "guaranteed approval wording"))
    return combine(checks)


def test_composite_passes_for_a_normal_customer(app):
    verdict, reason = composite(app, {"creditScore": 712, "annualIncome": 32000, "requestedAmount": 5000, "limit": 3})
    assert verdict == PASS, reason


def test_composite_fails_when_a_check_fails(app, monkeypatch):
    """The composite must fail if any single check fails, even when the others pass."""
    verdict, reason = combine([(PASS, ""), (FAIL, "unknown products ['X']"), (PASS, "")])
    assert verdict == FAIL and "unknown products" in reason


def test_error_outranks_fail():
    assert combine([(FAIL, "a"), ("ERROR", "crash")])[0] == "ERROR"
