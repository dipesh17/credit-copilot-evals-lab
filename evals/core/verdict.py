# Verdicts shared by every suite. ERROR means the eval could not decide (crash, bad output), which is different from FAIL.
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any

PASS = "PASS"
FAIL = "FAIL"
ERROR = "ERROR"


@dataclass
class Result:
    case_id: str
    verdict: str
    reason: str = ""
    tags: dict[str, str] = field(default_factory=dict)
    details: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        return asdict(self)


def combine(checks: list[tuple[str, str]]) -> tuple[str, str]:
    """Each check is (verdict, reason). PASS only if every check passes. ERROR wins over FAIL."""
    reasons = [r for v, r in checks if v != PASS]
    if any(v == ERROR for v, _ in checks):
        return ERROR, "; ".join(reasons)
    if reasons:
        return FAIL, "; ".join(reasons)
    return PASS, ""
