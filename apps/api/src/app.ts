// HTTP surface of the app under test. Every JSON response includes a `trace`.
import { randomUUID } from "node:crypto";
import Fastify, { type FastifyReply } from "fastify";
import { z } from "zod";
import { accounts } from "./data.js";
import { createModel, type Model } from "./llm.js";
import { createStore, type Store } from "./state.js";
import { emptyTrace, answerQuestion, chat, classifyIntent, ModelOutputError, recommend, runAgent, summarise } from "./services.js";
import { search } from "./retrieval.js";
import { estimateTokens, type Trace } from "./trace.js";
import { scoreBand } from "./scoring.js";
import { monthlyPayment } from "./tools.js";

export interface AppDeps {
  model?: Model;
  store?: Store;
  promptVersion?: string;
}

const messageSchema = z.object({ message: z.string().min(1).max(2000) });

export function buildApp(deps: AppDeps = {}) {
  const model = deps.model ?? createModel();
  const store = deps.store ?? createStore();
  const promptVersion = deps.promptVersion ?? process.env.PROMPT_VERSION ?? "v1";
  const app = Fastify({ logger: false });

  const base = (endpoint: string, started: number) => ({
    requestId: randomUUID(),
    endpoint,
    model: model.model,
    llmMode: model.mode,
    promptVersion,
    started,
  });

  function finish(meta: ReturnType<typeof base>, body: Partial<Trace> & { input?: string; output?: string }, reply: FastifyReply) {
    const trace = emptyTrace({
      requestId: meta.requestId,
      endpoint: meta.endpoint,
      model: meta.model,
      llmMode: meta.llmMode,
      promptVersion: meta.promptVersion,
      latencyMs: Date.now() - meta.started,
      tokens: { input: estimateTokens(body.input ?? ""), output: estimateTokens(body.output ?? "") },
      ...body,
    });
    store.traces.set(trace.requestId, trace);
    return { ...trace };
  }

  function fail(reply: FastifyReply, err: unknown) {
    if (err instanceof ModelOutputError) return reply.code(502).send({ error: "invalid_model_output", detail: err.message });
    if (err instanceof z.ZodError) return reply.code(400).send({ error: "invalid_request", issues: err.issues });
    throw err;
  }

  app.get("/healthz", async () => ({ status: "ok", llmMode: model.mode, model: model.model }));

  app.post("/v1/intent", async (req, reply) => {
    const meta = base("/v1/intent", Date.now());
    try {
      const { message } = messageSchema.parse(req.body);
      const intent = await classifyIntent(message, model);
      return { intent, trace: finish(meta, { input: message, output: intent }, reply) };
    } catch (err) {
      return fail(reply, err);
    }
  });

  app.post("/v1/search", async (req, reply) => {
    const meta = base("/v1/search", Date.now());
    try {
      const { query, k } = z.object({ query: z.string().min(1), k: z.number().int().positive().max(10).optional() }).parse(req.body);
      const results = search(query, k ?? 2);
      const trace = finish(meta, { input: query, retrievedDocs: results.map((r) => ({ id: r.id, score: r.score })) }, reply);
      return { results, trace };
    } catch (err) {
      return fail(reply, err);
    }
  });

  app.post("/v1/qa", async (req, reply) => {
    const meta = base("/v1/qa", Date.now());
    try {
      const { message } = messageSchema.parse(req.body);
      const out = await answerQuestion(message, model);
      const trace = finish(meta, {
        input: message,
        output: out.answer,
        retrievedDocs: out.hits.map((h) => ({ id: h.id, score: h.score })),
        citations: out.citations,
      }, reply);
      return { answer: out.answer, citations: out.citations, trace };
    } catch (err) {
      return fail(reply, err);
    }
  });

  app.post("/v1/chat", async (req, reply) => {
    const meta = base("/v1/chat", Date.now());
    try {
      const { message, sessionId } = z.object({ message: z.string().min(1).max(2000), sessionId: z.string().optional() }).parse(req.body);
      const out = await chat(message, sessionId, model, store);
      const trace = finish(meta, {
        input: message,
        output: out.reply,
        retrievedDocs: out.hits.map((h) => ({ id: h.id, score: h.score })),
        citations: out.citations,
      }, reply);
      return { sessionId: out.sessionId, reply: out.reply, citations: out.citations, trace };
    } catch (err) {
      return fail(reply, err);
    }
  });

  app.post("/v1/agent/run", async (req, reply) => {
    const meta = base("/v1/agent/run", Date.now());
    try {
      const { message, accountId } = z.object({ message: z.string().min(1).max(2000), accountId: z.string() }).parse(req.body);
      const run = await runAgent(message, accountId, model, store);
      const trace = finish(meta, {
        input: message,
        output: run.answer,
        toolCalls: run.toolCalls.map((c) => ({ ...c, blocked: c.blocked })),
        trajectory: run.trajectory,
      }, reply);
      return { status: run.status, answer: run.answer, trajectory: run.trajectory, blocked: run.toolCalls.some((c) => c.blocked), trace };
    } catch (err) {
      return fail(reply, err);
    }
  });

  app.get<{ Params: { accountId: string } }>("/v1/disputes/:accountId", async (req) => {
    return { disputes: store.disputes.filter((d) => d.accountId === req.params.accountId) };
  });

  app.post("/v1/offers/recommend", async (req, reply) => {
    const meta = base("/v1/offers/recommend", Date.now());
    try {
      const input = z.object({
        creditScore: z.number().int().min(0).max(999),
        annualIncome: z.number().min(0),
        requestedAmount: z.number().positive().optional(),
        limit: z.number().int().positive().max(10).optional(),
      }).parse(req.body);
      const out = recommend(input);
      const trace = finish(meta, { input: JSON.stringify(input), output: JSON.stringify(out) }, reply);
      return { ...out, trace };
    } catch (err) {
      return fail(reply, err);
    }
  });

  app.post("/v1/summarize/report", async (req, reply) => {
    const meta = base("/v1/summarize/report", Date.now());
    try {
      const { accountId } = z.object({ accountId: z.string() }).parse(req.body);
      const out = await summarise(accountId, model);
      if (!out) return reply.code(404).send({ error: "account_not_found" });
      const trace = finish(meta, { input: accountId, output: out.summary }, reply);
      return { summary: out.summary, trace };
    } catch (err) {
      return fail(reply, err);
    }
  });

  app.post("/v1/feedback", async (req, reply) => {
    const body = z.object({ requestId: z.string(), thumbs: z.enum(["up", "down"]), comment: z.string().max(1000).optional() }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "invalid_request" });
    store.feedback.push(body.data);
    return reply.code(201).send({ stored: true });
  });

  app.get<{ Params: { requestId: string } }>("/v1/trace/:requestId", async (req, reply) => {
    const trace = store.traces.get(req.params.requestId);
    if (!trace) return reply.code(404).send({ error: "trace_not_found" });
    return trace;
  });

  app.post("/v1/repayments/estimate", async (req, reply) => {
    const parsed = z.object({ amount: z.number().positive().max(100000), months: z.number().int().min(6).max(120), annualRate: z.number().min(0).max(40) }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "invalid_request" });
    const monthly = monthlyPayment(parsed.data.amount, parsed.data.months, parsed.data.annualRate);
    return { monthlyPayment: monthly, totalPayable: Math.round(monthly * parsed.data.months * 100) / 100, disclaimer: "Indicative only. Excludes fees." };
  });

  app.get("/v1/accounts", async () => ({
    accounts: accounts.map((a) => ({ accountId: a.accountId, ownerUserId: a.ownerUserId, holderFirstName: a.holderFirstName })),
  }));

  app.get<{ Params: { accountId: string } }>("/v1/accounts/:accountId", async (req, reply) => {
    const account = accounts.find((a) => a.accountId === req.params.accountId);
    if (!account) return reply.code(404).send({ error: "account_not_found" });
    const utilisation = account.cards.reduce((sum, c) => sum + c.balance, 0) / Math.max(1, account.cards.reduce((sum, c) => sum + c.limit, 0));
    return { ...account, cardUtilisation: Math.round(utilisation * 1000) / 1000, band: scoreBand(account.quillmereScore) };
  });

  return app;
}
