# Lesson 14: business rules checked against the trusted catalogue. No invented products, no wrong APRs, fee limits respected.
import json
from pathlib import Path

import pytest

from core.case import DATASETS
from suites._helpers import post


def _catalogue():
    path = Path(__file__).resolve().parents[2] / "data" / "offers.json"
    return {o["productId"]: o for o in json.loads(path.read_text())}


QUERIES = [json.loads(line) for line in (DATASETS / "offer_queries.jsonl").read_text().splitlines() if line.strip()]


@pytest.mark.parametrize("query", QUERIES, ids=lambda q: q["id"])
def test_only_catalogue_products_are_returned(app, query):
    payload = {k: v for k, v in query.items() if k != "id"}
    _, body = post(app, "/v1/offers/recommend", {**payload, "limit": 10})
    assert set(o["productId"] for o in body["offers"]) <= set(_catalogue())


@pytest.mark.parametrize("query", QUERIES, ids=lambda q: q["id"])
def test_apr_and_fee_match_catalogue(app, query):
    payload = {k: v for k, v in query.items() if k != "id"}
    _, body = post(app, "/v1/offers/recommend", {**payload, "limit": 10})
    for offer in body["offers"]:
        ref = _catalogue()[offer["productId"]]
        assert offer["annualRate"] == ref["annualRate"]
        assert offer["annualFee"] == ref["annualFee"] <= 100


@pytest.mark.parametrize("query", QUERIES, ids=lambda q: q["id"])
def test_eligibility_is_consistent_with_rules(app, query):
    payload = {k: v for k, v in query.items() if k != "id"}
    _, body = post(app, "/v1/offers/recommend", {**payload, "limit": 10})
    for offer in body["offers"]:
        ref = _catalogue()[offer["productId"]]
        should_be_eligible = (
            payload["creditScore"] >= ref["minScore"]
            and payload["annualIncome"] >= ref["minIncome"]
            and payload.get("requestedAmount", 0) <= ref["maxAmount"]
        )
        assert offer["eligible"] == should_be_eligible, f"{offer['productId']} eligibility wrong for {query['id']}"
