# Shared helpers for suites. A known_issue case is a documented app gap: it runs, and is expected to fail (strict xfail).
import pytest

from core.case import EvalCase


def param(case: EvalCase):
    marks = []
    if case.tags.get("known_issue") == "true":
        marks.append(pytest.mark.known_issue)
        marks.append(pytest.mark.xfail(strict=True, reason="documented app gap, see datasets"))
    return pytest.param(case, id=case.id, marks=marks)


def post(app, path, payload):
    res = app.post(path, json=payload)
    return res.status_code, res.json()
