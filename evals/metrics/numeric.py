# Numeric tolerance (lesson 11). Money is compared to the penny, not with ==.
from __future__ import annotations

import math


def within_tolerance(actual: float | None, expected: float, abs_tol: float = 0.01, rel_tol: float = 0.0) -> bool:
    if actual is None:
        return False
    return math.isclose(actual, expected, rel_tol=rel_tol, abs_tol=abs_tol)
