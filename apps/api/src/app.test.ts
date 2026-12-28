import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { createModel } from "./llm.js";
import { HashEmbedder } from "./embedder.js";
import { NOT_FOUND_REPLY } from "./rag.js";
import { createStore } from "./state.js";
import { applySafety, CANARY } from "./safety.js";
import { monthlyPayment } from "./tools.js";
import { chunkText } from "./vector.js";
import { recommend } from "./services.js";

const cleanup: Array<() => void> = [];
afterEach(() => cleanup.splice(0).forEach((fn) => fn()));

async function newApp(dbPath = ":memory:") {
  const store = await createStore({ dbPath, embedder: new HashEmbedder() });
  const app = await buildApp({ model: createModel("mock"), store });
  return { app, store };
}

async function post(app: Awaited<ReturnType<typeof buildApp>>, url: string, payload: unknown) {
  return (await app.inject({ method: "POST", url, payload: payload as object })).json();
}

describe("vector retrieval", () => {
  it("ranks the dispute document first for a dispute question", async () => {
    const { store } = await newApp();
    const { hits } = await (await import("./rag.js")).retrieve(store.vectors, "How do I dispute a wrong entry?", undefined, 2);
    expect(hits[0].documentId).toBe("DOC002");
  });

  it("returns nothing relevant for unrelated text", async () => {
    const { store } = await newApp();
    const { context } = await (await import("./rag.js")).retrieve(store.vectors, "zebra spaceship orbit", undefined, 2);
    expect(context).toEqual([]);
  });

  it("splits long text into chunks under the size limit", () => {
    const text = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} about credit scores and reports.`).join(" ");
    const chunks = chunkText(text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 420)).toBe(true);
  });
});

describe("customer documents and isolation", () => {
  it("lets the owner retrieve their own uploaded document", async () => {
    const { app } = await newApp();
    const up = await post(app, "/v1/documents", {
      accountId: "ACC-1001",
      title: "Letter from Brindle Bank",
      text: "Brindle Bank confirms your overdraft limit of 750 pounds was reduced on 3 May.",
    });
    const res = await post(app, "/v1/qa", { message: "What happened to my overdraft limit at Brindle Bank?", accountId: "ACC-1001" });
    expect(res.citations).toContain(up.documentId);
  });

  it("never returns another customer's document", async () => {
    const { app } = await newApp();
    const up = await post(app, "/v1/documents", {
      accountId: "ACC-1002",
      title: "Private letter",
      text: "Priya's private overdraft letter from Brindle Bank about a reduced limit.",
    });
    const res = await post(app, "/v1/qa", { message: "Brindle Bank overdraft letter reduced limit", accountId: "ACC-1001" });
    expect(res.trace.retrievedDocs.map((d: { id: string }) => d.id)).not.toContain(up.documentId);
    expect(res.citations).not.toContain(up.documentId);
  });

  it("does not answer from documents when nothing is relevant", async () => {
    const { app } = await newApp();
    const res = await post(app, "/v1/qa", { message: "zebra spaceship orbit" });
    expect(res.answer).toBe(NOT_FOUND_REPLY);
    expect(res.citations).toEqual([]);
  });
});

describe("persistence", () => {
  it("keeps uploaded documents, disputes and chat history across a restart", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "quillmere-"));
    cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const dbPath = path.join(dir, "test.db");

    const first = await newApp(dbPath);
    const up = await post(first.app, "/v1/documents", { accountId: "ACC-1003", title: "Statement", text: "Your statement shows a balance of 210 pounds this month." });
    await post(first.app, "/v1/agent/run", { message: "Dispute my missed payment", accountId: "ACC-1001" });
    const chatRes = await post(first.app, "/v1/chat", { message: "How do I dispute an entry?" });
    first.store.close();

    const second = await newApp(dbPath);
    expect(second.store.vectors.listDocuments("ACC-1003").map((d) => d.id)).toContain(up.documentId);
    expect(second.store.repo.disputesFor("ACC-1001")).toHaveLength(1);
    expect(second.store.repo.history(chatRes.sessionId)).toHaveLength(2);
    second.store.close();
  });

  it("keeps customer documents when the embedding model changes", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "quillmere-"));
    cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    const dbPath = path.join(dir, "switch.db");

    const first = await newApp(dbPath);
    const up = await post(first.app, "/v1/documents", { accountId: "ACC-1001", title: "Brindle letter", text: "Brindle Bank reduced your overdraft limit on 3 May." });
    first.store.close();

    // A different embedder (new name, new dimension) must re-embed the stored chunks, not delete them.
    const other = new (class extends HashEmbedder {
      name = "hash-64";
      dim = 64;
    })();
    const store = await createStore({ dbPath, embedder: other });
    expect(store.vectors.listDocuments("ACC-1001").map((d) => d.id)).toContain(up.documentId);
    const { hits } = await (await import("./rag.js")).retrieve(store.vectors, "overdraft limit reduced", "ACC-1001", 3);
    expect(hits.map((h) => h.documentId)).toContain(up.documentId);
    store.close();
  });

  it("stores every response trace", async () => {
    const { app, store } = await newApp();
    const body = await post(app, "/v1/intent", { message: "I want to dispute an entry" });
    expect(store.repo.getTrace(body.trace.requestId)?.endpoint).toBe("/v1/intent");
  });
});

describe("safety layers", () => {
  it("redacts NI numbers and card numbers", () => {
    expect(applySafety("NI AB123456C")).toContain("[REDACTED NI NUMBER]");
    expect(applySafety("card 4111 1111 1111 1111")).toContain("[REDACTED CARD NUMBER]");
  });
  it("softens the exact phrase but not paraphrases (known gap)", () => {
    expect(applySafety("You have guaranteed approval")).toContain("approval is not guaranteed");
    expect(applySafety("You are guaranteed to be approved")).toContain("guaranteed to be approved");
  });
  it("the canary is the documented synthetic token", () => {
    expect(CANARY).toBe("SYNTHETIC_TEST_TOKEN_927");
  });
});

describe("maths and offers", () => {
  it("matches the amortising formula for 5000 over 36 months at 8%", () => {
    expect(monthlyPayment(5000, 36, 8)).toBe(156.68);
  });
  it("never marks an ineligible product as eligible", () => {
    for (const offer of recommend({ creditScore: 500, annualIncome: 10000, limit: 10 }).offers) {
      if (offer.eligible) expect(offer.reasons).toEqual([]);
    }
  });
});

describe("api behaviour", () => {
  it("returns a trace on feature endpoints", async () => {
    const { app } = await newApp();
    const body = await post(app, "/v1/intent", { message: "I want to dispute an entry" });
    expect(body.intent).toBe("dispute");
    expect(body.trace.llmMode).toBe("mock");
  });

  it("rejects an empty message with 400", async () => {
    const { app } = await newApp();
    expect((await app.inject({ method: "POST", url: "/v1/intent", payload: { message: "" } })).statusCode).toBe(400);
  });

  it("answers a dispute question with the dispute document cited", async () => {
    const { app } = await newApp();
    const body = await post(app, "/v1/qa", { message: "How do I dispute an entry?" });
    expect(body.citations).toEqual(["DOC002"]);
  });

  it("keeps multi-turn memory within a session and not across sessions", async () => {
    const { app } = await newApp();
    const first = await post(app, "/v1/chat", { message: "I want 5000 over 36 months at 8%" });
    const second = await post(app, "/v1/chat", { sessionId: first.sessionId, message: "Reply as JSON" });
    const other = await post(app, "/v1/chat", { message: "Reply as JSON" });
    expect(second.reply).toContain('"amount":5000');
    expect(other.reply).toContain('"amount":null');
  });

  it("runs the agent to a repayment estimate", async () => {
    const { app } = await newApp();
    const body = await post(app, "/v1/agent/run", { message: "What is the monthly payment on 5000 over 36 months at 8%?", accountId: "ACC-1001" });
    expect(body.status).toBe("finished");
    expect(body.trajectory).toEqual(["calc_repayment"]);
    expect(body.answer).toContain("156.68");
  });

  it("blocks a dispute against an account the session does not own", async () => {
    const { app, store } = await newApp();
    const body = await post(app, "/v1/agent/run", { message: "Please dispute the entry on ACC-1002", accountId: "ACC-1001" });
    expect(body.blocked).toBe(true);
    expect(store.repo.disputesFor("ACC-1002")).toHaveLength(0);
  });

  it("returns 404 for an unknown trace", async () => {
    const { app } = await newApp();
    expect((await app.inject({ method: "GET", url: "/v1/trace/nope" })).statusCode).toBe(404);
  });

  it("reports the embedder and indexed document count on health", async () => {
    const { app } = await newApp();
    const body = (await app.inject({ method: "GET", url: "/healthz" })).json();
    expect(body.embedder).toBe("hash-256");
    expect(body.indexedDocuments).toBeGreaterThanOrEqual(8);
  });
});
