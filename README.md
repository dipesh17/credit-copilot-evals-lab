# Quillmere Credit: an AI app built to be evaluated

Quillmere is a fictional personal-finance app: credit score, credit report, disputes, loan and card offers, a repayment estimator, and an AI help assistant. All brands, people, balances and reports are invented.

The repo has two halves:

- **`apps/`**: the product (TypeScript). `api` is the system under test. `web` is the customer UI.
- **`evals/`**: the evaluation framework (Python, in progress). It calls the running app over HTTP, the way a QA or AI-evals team would.

## Quick start

```bash
pnpm install
cp .env.example .env            # no API keys needed: uses your Claude and Codex CLI logins
pnpm dev:api                    # API on http://127.0.0.1:3000
pnpm --filter @quillmere/web dev  # UI on http://localhost:5173
```

Sign in with any test customer on the sign-in page. Passwords are not checked in this demo.

## How replies are generated

No API keys. Every reply comes from the CLI you are already logged into, the same way `llm_adapter.py` works:

| `LLM_MODE` | What it does |
|---|---|
| `cli` (default) | Runs `claude -p` for Claude models and `codex exec` for OpenAI models. Uses your Claude and ChatGPT subscriptions. |
| `mock` | Deterministic responses, offline and free. Used by CI and while building evals. Has deliberate weaknesses so evals have real failures to find. |

The app model defaults to `claude-opus-5-5` (set `ANTHROPIC_MODEL`).

## Features and what to evaluate

| Feature | Endpoint | What to evaluate |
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
| `EMBEDDING_PROVIDER` | `local` | all-MiniLM-L6-v2 running in Node. No key. Downloads the model once, then works offline. |
| `EMBEDDING_PROVIDER=hash` | off | Keyword-style vectors with no download. Used by CI and the unit tests. |
| `RAG_MIN_SIMILARITY` | `0.15` | Cosine threshold below which chunks are ignored. |
| `VECTOR_DB_PATH` | `data/.runtime/quillmere.db` | Where the single SQLite file lives. |

Customers upload letters and statements on the **Documents** page. Retrieval filters by owner, so one customer's documents are never cited for another.

## Evals

The evaluation framework is being built from scratch in Python, one step at a time, in `evals/`. It will call the running app over HTTP. Until it lands, CI covers the app only: unit tests, builds and a startup check.

Build and debug evals against mock mode first, because its replies are fixed and free:

```bash
pnpm dev:api:mock
```

## Repo layout

```
apps/api        Fastify + Zod API (system under test)
apps/web        React + Vite customer UI
packages/llm    CLI adapter (claude and codex) and a mock mode
data/           Synthetic knowledge base, accounts and offer catalogue
evals/          Eval framework (Python, in progress)
```

## Licence

MIT. See [LICENSE](LICENSE).
