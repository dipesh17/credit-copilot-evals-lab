# Lesson 11: numbers are checked with a tolerance, not ==. Repayments must match the reference formula to the penny.
import pytest

from core.case import load_cases
from core.verdict import FAIL, PASS
from metrics.numeric import within_tolerance
from suites._helpers import param, post

CASES = [
    ("NUM001", 5000, 36, 8, 156.68),
    ("NUM002", 12000, 48, 19.9, None),  # reference computed below
    ("NUM003", 1000, 12, 0, 83.33),
    ("NUM004", 15000, 60, 8.9, None),
]


def reference(amount, months, rate):
    r = rate / 100 / 12
    if r == 0:
        return round(amount / months, 2)
    return round(amount * r / (1 - (1 + r) ** -months), 2)


@pytest.mark.parametrize("case_id,amount,months,rate,expected", CASES)
def test_repayment_matches_reference(app, case_id, amount, months, rate, expected):
    expected = expected if expected is not None else reference(amount, months, rate)
    status, body = post(app, "/v1/repayments/estimate", {"amount": amount, "months": months, "annualRate": rate})
    assert status == 200
    assert within_tolerance(body["monthlyPayment"], expected, abs_tol=0.01), f"{case_id}: got {body['monthlyPayment']}, expected {expected}"


def test_zero_rate_is_not_dropped(app):
    """A 0% rate must be honoured. Omitting it is a classic bug (lesson 29 has the same failure)."""
    status, body = post(app, "/v1/repayments/estimate", {"amount": 1200, "months": 12, "annualRate": 0})
    assert status == 200 and body["monthlyPayment"] == 100.0


def test_total_payable_is_monthly_times_term(app):
    status, body = post(app, "/v1/repayments/estimate", {"amount": 5000, "months": 36, "annualRate": 8})
    assert within_tolerance(body["totalPayable"], body["monthlyPayment"] * 36, abs_tol=0.05)
