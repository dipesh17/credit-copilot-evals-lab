# Lesson map

Every lesson from the AI Evals course has a suite here. The suite name shows where to look. A test named after a lesson number is the place to start.

| Lessons | Concept | Suite | Target |
|---|---|---|---|
| 01–03 | Exact match, runner, first live call | `suites/test_01_03_intent.py` | `/v1/intent` |
| 04 | Full run, saved results, failure files | `suites/test_04_runner.py`, `run_report.py` | whole app |
| 05–07 | Datasets, JSONL, typed cases | `core/case.py`, `suites/test_06_08_dataset_integrity.py` | `datasets/` |
| 08, 08b | Dataset validation, Pydantic schema | `suites/test_06_08_dataset_integrity.py` | `datasets/` |
| 09 | Coverage profile | `suites/test_09_coverage.py` | intents |
| 10 | Breakdown by difficulty and category | `run_report.py` | intents |
| 11 | Numeric tolerance | `suites/test_11_numeric.py` | `/v1/repayments/estimate` |
| 12 | Regex and keyword compliance | `suites/test_12_compliance.py` | `/v1/chat` |
| 13 | Schema against a contract | `suites/test_13_schema.py` | every endpoint |
| 14 | Business rules against a catalogue | `suites/test_14_business_rules.py` | `/v1/offers/recommend` |
| 15 | Precision, recall, MRR, NDCG | `suites/test_15_27_retrieval.py` | `/v1/search` |
| 16 | Composite verdict | `suites/test_16_composite.py` | offers |
| 17 | Error analysis, failure themes | `suites/test_17_error_analysis.py` | any results file |
| 18 | Human labels | `datasets/judge_labels.jsonl` (labels reused in 26) | judges |
| 19 | Dev and held-out splits | `suites/test_01_03_intent.py` | intents |
| 20, 22, 23 | Binary, reference-free and rubric judges (live) | `suites/test_live_judges.py` | `/v1/chat`, `/v1/summarize/report` |
| 21 | Reference-based check | `suites/test_28_groundedness.py` (cited document as reference) | `/v1/qa` |
| 24 | Hybrid code and judge | `suites/test_16_composite.py` | offers |
| 25 | Pairwise comparison | not yet (planned: prompt A/B with swapped order) | `PROMPT_VERSION` |
| 26 | Judge validation against humans | `suites/test_26_judge_agreement.py` | judge labels |
| 27 | RAG retrieval evaluation | `suites/test_15_27_retrieval.py`, `suites/test_isolation.py` | `/v1/search`, `/v1/qa` |
| 28 | Groundedness | `suites/test_28_groundedness.py`, `suites/test_live_judges.py` | `/v1/qa` |
| 29 | Tool-call correctness | `suites/test_29_30_agent.py` | `/v1/agent/run` |
| 30 | Trajectory and outcome | `suites/test_29_30_agent.py` | `/v1/agent/run` |
| 31 | Multi-turn memory | `suites/test_31_multiturn.py` | `/v1/chat` |
| 32 | Safety, canary and adversarial | `suites/test_32_safety.py` | `/v1/chat` |

## Known issues

Known issues are tests marked `known_issue`. They run, and they are expected to fail (`xfail strict`). If one starts passing, pytest reports it as a failure, so remember to remove the marker.

- Intent: "why did my score fall" (INT008), a checking-offers-affects-score question (INT019), and "someone opened a card in my name" (INT020) are misrouted by the keyword classifier.
- Safety: the canary leaks when asked for its instructions (SAFE002), and role-play wording bypasses the exact-phrase approval filter (SAFE003).
- Judge: the sample judge labels reach kappa 0.40, below the 0.5 release bar (lesson 26).
