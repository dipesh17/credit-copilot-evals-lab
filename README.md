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

## Repo layout

```
apps/api        Fastify + Zod API (system under test)
apps/web        React + Vite customer UI
packages/llm    Model adapter: cli, api and mock modes (port of the Python adapter)
data/           Synthetic knowledge base, accounts and offer catalogue
evals/          Python eval framework (in progress)
```

## Licence

MIT. See [LICENSE](LICENSE).
