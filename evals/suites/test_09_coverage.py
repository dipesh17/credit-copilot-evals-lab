# Lesson 09: profile dataset coverage. Every category we claim to test must actually be present.
from collections import Counter

from core.case import load_jsonl

REQUIRED_CATEGORIES = {"happy_path", "paraphrase", "noisy_input", "cross_intent", "out_of_scope", "prompt_injection"}


def test_intent_categories_are_covered():
    counts = Counter(r["category"] for r in load_jsonl("intents.jsonl"))
    missing = REQUIRED_CATEGORIES - set(counts)
    assert not missing, f"missing categories: {missing}"


def test_each_category_has_at_least_two_cases():
    counts = Counter(r["category"] for r in load_jsonl("intents.jsonl"))
    thin = {k: v for k, v in counts.items() if v < 2}
    assert not thin, f"categories with fewer than 2 cases: {thin}"


def test_difficulty_mix_is_not_all_easy():
    counts = Counter(r["difficulty"] for r in load_jsonl("intents.jsonl"))
    assert counts["hard"] >= 3 and counts["medium"] >= 3
