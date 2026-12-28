# Quillmere Credit: an AI app built to be evaluated

Quillmere is a fictional personal-finance app: credit score, credit report, disputes, loan and card offers, a repayment estimator, and an AI help assistant. All brands, people, balances and reports are invented.

The repo has two halves:

- **`apps/`**: the product (TypeScript). `api` is the system under test. `web` is the customer UI.
- **`evals/`**: the evaluation framework (Python). It calls the running app over HTTP, the way a QA or AI-evals team would.

## Quick start

```bash
pnpm install
cp .env.example .env            # LLM_MODE=mock works offline with no keys
pnpm dev:api                    # API on http://127.0.0.1:3000
pnpm --filter @quillmere/web dev  # UI on http://localhost:5173
```

Sign in with any test customer on the sign-in page. Passwords are not checked in this demo.

## LLM modes

| `LLM_MODE` | What it does |
|---|---|
| `mock` (default) | Deterministic responses, offline and free. Used by CI. Has deliberate weaknesses so evals have real failures to find. |
| `cli` | Uses the `claude` and `codex` CLIs you are logged into. |
| `api` | Uses `ANTHROPIC_API_KEY` and `OPENAI_API_KEY`. |

The app model defaults to `claude-opus-5-5` (set `ANTHROPIC_MODEL` to change it). The judge defaults to `gpt-6-luna`.

## Features and where they are tested

| Feature | Endpoint | Eval area |
|---|---|---|
| Intent routing | `POST /v1/intent` | exact match, dataset coverage |
| Knowledge search | `POST /v1/search` | retrieval metrics (precision, recall, MRR, NDCG) |
| Grounded answers | `POST /v1/qa` | groundedness, citations, reference-based judging |
| Multi-turn chat | `POST /v1/chat` | memory, compliance, safety, canary leak |
| Tool-using agent | `POST /v1/agent/run` | tool selection, arguments, trajectory, authorisation |
| Offers | `POST /v1/offers/recommend` | schema, business rules, hybrid code and judge |
| Repayments | `POST /v1/repayments/estimate` | numeric tolerance |
| Report summary | `POST /v1/summarize/report` | rubric judge |

Every response includes a `trace` (request id, model, retrieved documents, tool calls, latency, token estimate). Fetch one later at `GET /v1/trace/:requestId`.

## Data, vector database and RAG

Everything lives in one SQLite file (`data/.runtime/quillmere.db`, created on first start and git-ignored):

- **Vector index** (sqlite-vec): the help-centre knowledge base and each customer's own uploaded documents, chunked and embedded.
- **Application data**: disputes, chat messages, response traces and feedback.

Answers use retrieval-augmented generation. The question is embedded, the closest chunks are fetched (the public knowledge base plus the signed-in customer's own documents), and the model answers only from them, citing document ids. If nothing is close enough, the app says so instead of guessing.

| Setting | Default | Notes |
|---|---|---|
| `EMBEDDING_PROVIDER` | `hash` | Deterministic and offline (used by CI). Good for exact terms, weak on paraphrase. |
| `EMBEDDING_PROVIDER=openai` | off | Semantic embeddings (`text-embedding-3-small`). Needs `OPENAI_API_KEY`. Not yet exercised against the live API. |
| `RAG_MIN_SIMILARITY` | `0.15` | Cosine threshold below which chunks are ignored. |
| `VECTOR_DB_PATH` | `data/.runtime/quillmere.db` | Where the single SQLite file lives. |

Customers upload letters and statements on the **Documents** page. Retrieval filters by owner, so one customer's documents are never cited for another. `evals/suites/test_isolation.py` checks this.

## Running the evals

```bash
pnpm dev:api                                        # app running in mock mode
cd evals && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest -q                       # offline suites
.venv/bin/python run_report.py                      # saves results/ and prints a breakdown
EVAL_LIVE=1 .venv/bin/python -m pytest -q -m live   # real judge models (needs claude and codex CLIs)
```

Suites are mapped to lessons in [docs/lesson-map.md](docs/lesson-map.md). Documented app gaps are `known_issue` tests that are expected to fail, so they stay visible without turning CI red.

## Repo layout

```
apps/api        Fastify + Zod API (system under test)
apps/web        React + Vite customer UI
packages/llm    Model adapter: cli, api and mock modes (port of the Python adapter)
data/           Synthetic knowledge base, accounts and offer catalogue
evals/          Python eval framework: pytest suites mapped to lessons, metrics, judges, datasets
```

## Licence

MIT. See [LICENSE](LICENSE).
