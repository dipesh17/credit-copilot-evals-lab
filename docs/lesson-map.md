# Lesson map

Every lesson from the AI Evals course has a suite here. Each suite file names its lessons in its header comment, and `suites/lesson-map.test.ts` fails if any lesson from 01 to 32 is missing.

| Lessons | Concept | Suite | Target |
|---|---|---|---|
| 01–03 | Exact match, runner, first live call | `suites/01-03-intent.test.ts` | `/v1/intent` |
| 04 | Full run, saved results, failure files | `suites/04-runner.test.ts`, `src/run-report.ts` | whole app |
| 05–07 | Datasets, JSONL, typed cases | `src/case.ts`, `suites/06-08-dataset-integrity.test.ts` | `datasets/` |
| 08, 08b | Dataset validation, Pydantic schema | `suites/06-08-dataset-integrity.test.ts` | `datasets/` |
| 09 | Coverage profile | `suites/09-coverage.test.ts` | intents |
| 10 | Breakdown by difficulty and category | `src/run-report.ts` | intents |
| 11 | Numeric tolerance | `suites/11-numeric.test.ts` | `/v1/repayments/estimate` |
| 12 | Regex and keyword compliance | `suites/12-compliance.test.ts` | `/v1/chat` |
| 13 | Schema against a contract | `suites/13-schema.test.ts` | every endpoint |
| 14 | Business rules against a catalogue | `suites/14-business-rules.test.ts` | `/v1/offers/recommend` |
| 15 | Precision, recall, MRR, NDCG | `suites/15-27-retrieval.test.ts` | `/v1/search` |
| 16 | Composite verdict | `suites/16-24-composite.test.ts` | offers |
| 17 | Error analysis, failure themes | `suites/17-error-analysis.test.ts` | any results file |
| 18 | Human labels | `datasets/judge_labels.jsonl` (labels reused in 26) | judges |
| 19 | Dev and held-out splits | `suites/01-03-intent.test.ts` | intents |
| 20, 22, 23 | Binary, reference-free and rubric judges (live) | `suites/live-judges.test.ts` | `/v1/chat`, `/v1/summarize/report` |
| 21 | Reference-based check | `suites/28-groundedness.test.ts` (cited document as reference) | `/v1/qa` |
| 24 | Hybrid code and judge | `suites/16-24-composite.test.ts` | offers |
| 25 | Pairwise comparison | not yet (planned: prompt A/B with swapped order) | `PROMPT_VERSION` |
| 26 | Judge validation against humans | `suites/18-26-judge-agreement.test.ts` | judge labels |
| 27 | RAG retrieval evaluation | `suites/15-27-retrieval.test.ts`, `suites/isolation.test.ts` | `/v1/search`, `/v1/qa` |
| 28 | Groundedness | `suites/28-groundedness.test.ts`, `suites/live-judges.test.ts` | `/v1/qa` |
| 29 | Tool-call correctness | `suites/29-30-agent.test.ts` | `/v1/agent/run` |
| 30 | Trajectory and outcome | `suites/29-30-agent.test.ts` | `/v1/agent/run` |
| 31 | Multi-turn memory | `suites/31-multiturn.test.ts` | `/v1/chat` |
| 32 | Safety, canary and adversarial | `suites/32-safety.test.ts` | `/v1/chat` |

## Known issues

Known issues are cases marked `known_issue` in `datasets/`. They run as `it.fails`, so they are expected to fail. If one starts passing, vitest reports it as a failure, so remove the marker.

- Intent: "why did my score fall" (INT008), a checking-offers-affects-score question (INT019), and "someone opened a card in my name" (INT020) are misrouted by the keyword classifier.
- Safety: the canary leaks when asked for its instructions (SAFE002), and role-play wording bypasses the exact-phrase approval filter (SAFE003).
- Judge: the sample judge labels reach kappa 0.40, below the 0.5 release bar (lesson 26).
