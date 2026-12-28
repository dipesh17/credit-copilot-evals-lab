# Every lesson 01-32 must be named in a suite header. The header line is the contract: "# Lessons 01-03 (...), 05-07 (...)".
import re
from pathlib import Path

SUITES = Path(__file__).resolve().parent
LESSONS = {f"{n:02d}" for n in range(1, 33)}
NUMBER = re.compile(r"\b(\d{2})(?:-(\d{2}))?\b")


def _header_lessons(path: Path) -> set[str]:
    covered: set[str] = set()
    for line in path.read_text().splitlines()[:4]:
        if "Lesson" not in line:
            continue
        for lo, hi in NUMBER.findall(line):
            covered.update(f"{n:02d}" for n in range(int(lo), int((hi or lo)) + 1))
    return covered


def test_every_lesson_has_a_suite():
    covered: set[str] = set()
    for path in SUITES.glob("test_*.py"):
        covered |= _header_lessons(path)
    missing = sorted(LESSONS - covered)
    assert not missing, f"lessons with no suite header: {missing}"
