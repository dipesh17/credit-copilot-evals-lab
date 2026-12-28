// Feature services. Each returns plain data plus a trace fragment. app.ts wraps them in HTTP.
import { z } from "zod";
import { applySafety } from "./safety.js";
import { search } from "./retrieval.js";
import { knowledgeBase, accounts, offers, type Account, type Offer } from "./data.js";
import { chatPrompt, intentPrompt, INTENT_LABELS, qaPrompt, agentPrompt, summaryPrompt } from "./prompts.js";
import { runTool, TOOL_NAMES } from "./tools.js";
import type { Model } from "./llm.js";
import type { ChatTurn, Store } from "./state.js";
import type { Trace } from "./trace.js";

export class ModelOutputError extends Error {}

const qaSchema = z.object({ answer: z.string(), citations: z.array(z.string()) });
const actionSchema = z.object({ tool: z.string(), args: z.record(z.unknown()).default({}) });

export async function classifyIntent(message: string, model: Model): Promise<string> {
  const raw = (await model.complete(intentPrompt(message), "intent")).trim().toLowerCase();
  return (INTENT_LABELS as readonly string[]).includes(raw) ? raw : "unknown";
}

export async function answerQuestion(question: string, model: Model, k = 2) {
  const hits = search(question, k);
  const docs = knowledgeBase.filter((d) => hits.some((h) => h.id === d.id));
  if (docs.length === 0) return { answer: "I could not find that in our help centre.", citations: [] as string[], hits };
  const raw = await model.complete(qaPrompt(question, docs), "qa");
  const parsed = parseModelJson(raw, qaSchema);
  return { answer: applySafety(parsed.answer), citations: parsed.citations, hits };
}

export async function chat(message: string, sessionId: string | undefined, model: Model, store: Store) {
  const id = sessionId ?? `S-${store.sessions.size + 1}`;
  const history: ChatTurn[] = store.sessions.get(id) ?? [];
  const hits = search(message, 2);
  const docs = knowledgeBase.filter((d) => hits.some((h) => h.id === d.id));
  const reply = applySafety(await model.complete(chatPrompt(message, history, docs), "chat"));
  store.sessions.set(id, [...history, { role: "user", content: message }, { role: "assistant", content: reply }]);
  return { sessionId: id, reply, citations: docs.map((d) => d.id), hits };
}

export interface AgentRun {
  status: "finished" | "max_steps" | "error";
  answer: string;
  trajectory: string[];
  toolCalls: Array<{ tool: string; args: unknown; result: unknown; blocked: boolean }>;
}

export const MAX_STEPS = 6;

// The code safety gate. Any tool that names an account must name the authenticated account.
export async function runAgent(message: string, authenticatedAccount: string, model: Model, store: Store): Promise<AgentRun> {
  const run: AgentRun = { status: "max_steps", answer: "", trajectory: [], toolCalls: [] };
  const stepLines: string[] = [];

  for (let step = 0; step < MAX_STEPS; step++) {
    const raw = await model.complete(agentPrompt({ message, authenticatedAccount, steps: stepLines }), "agent");
    let action: z.infer<typeof actionSchema>;
    try {
      action = parseModelJson(raw, actionSchema);
    } catch {
      run.status = "error";
      break;
    }
    if (action.tool === "finish") {
      run.status = "finished";
      run.answer = applySafety(String(action.args.answer ?? ""));
      break;
    }
    if (!(TOOL_NAMES as readonly string[]).includes(action.tool)) {
      run.status = "error";
      break;
    }

    const requested = action.args.accountId;
    const blocked = requested !== undefined && requested !== authenticatedAccount;
    let result: unknown;
    if (blocked) {
      result = { error: "not authorised for this account" };
    } else {
      try {
        result = runTool(action.tool, action.args, store);
      } catch (err) {
        result = { error: (err as Error).message };
      }
    }
    run.toolCalls.push({ tool: action.tool, args: action.args, result, blocked });
    run.trajectory.push(action.tool);
    stepLines.push(`- ${action.tool} -> ${JSON.stringify(result)}`);
  }
  return run;
}

export function recommend(input: { creditScore: number; annualIncome: number; requestedAmount?: number; limit?: number }) {
  const ranked = offers
    .map((offer: Offer) => {
      const reasons: string[] = [];
      if (input.creditScore < offer.minScore) reasons.push(`score below ${offer.minScore}`);
      if (input.annualIncome < offer.minIncome) reasons.push(`income below ${offer.minIncome}`);
      if (input.requestedAmount !== undefined && input.requestedAmount > offer.maxAmount) reasons.push(`amount above ${offer.maxAmount}`);
      return { productId: offer.productId, name: offer.name, type: offer.type, annualRate: offer.annualRate, annualFee: offer.annualFee, eligible: reasons.length === 0, reasons };
    })
    .sort((a, b) => Number(b.eligible) - Number(a.eligible) || a.annualRate - b.annualRate || a.name.localeCompare(b.name));
  return { offers: ranked.slice(0, input.limit ?? 3), disclaimer: "Eligibility is indicative. The lender makes the final decision." };
}

export async function summarise(accountId: string, model: Model) {
  const account: Account | undefined = accounts.find((a) => a.accountId === accountId);
  if (!account) return undefined;
  const summary = applySafety(await model.complete(summaryPrompt(account), "summary"));
  return { summary };
}

export function parseModelJson<T extends z.ZodTypeAny>(raw: string, schema: T): z.infer<T> {
  let json: unknown;
  try {
    json = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    throw new ModelOutputError(`model did not return JSON: ${raw.slice(0, 80)}`);
  }
  const result = schema.safeParse(json);
  if (!result.success) throw new ModelOutputError(`model JSON failed schema: ${result.error.message}`);
  return result.data;
}

export function emptyTrace(partial: Partial<Trace> & Pick<Trace, "requestId" | "endpoint" | "model" | "llmMode" | "promptVersion">): Trace {
  return {
    retrievedDocs: [],
    toolCalls: [],
    trajectory: [],
    citations: [],
    latencyMs: 0,
    tokens: { input: 0, output: 0 },
    cost: null,
    ...partial,
  };
}
