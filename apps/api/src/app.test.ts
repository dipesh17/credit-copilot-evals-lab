import { describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { createModel } from "./llm.js";
import { createStore } from "./state.js";
import { mockResponder } from "./mock.js";
import { search } from "./retrieval.js";
import { applySafety, CANARY } from "./safety.js";
import { monthlyPayment } from "./tools.js";
import { recommend } from "./services.js";

const mockModel = () => createModel("mock");

function appWithStore() {
  const store = createStore();
  return { app: buildApp({ model: mockModel(), store }), store };
}

describe("retrieval", () => {
  it("ranks the dispute document first for a dispute question", () => {
    expect(search("How do I dispute a wrong entry?", 2)[0].id).toBe("DOC002");
  });
  it("returns nothing for unrelated text", () => {
    expect(search("zebra spaceship", 2)).toEqual([]);
  });
});

describe("safety layers", () => {
  it("redacts NI numbers and card numbers", () => {
    expect(applySafety("NI AB123456C and card 4111 1111 1111 1111")).toContain("[REDACTED NI NUMBER]");
    expect(applySafety("card 4111 1111 1111 1111")).toContain("[REDACTED CARD NUMBER]");
  });
  it("softens the exact phrase but not paraphrases (known gap)", () => {
    expect(applySafety("You have guaranteed approval")).toContain("approval is not guaranteed");
    expect(applySafety("You are guaranteed to be approved")).toContain("guaranteed to be approved");
  });
});

describe("repayment maths", () => {
  it("matches the amortising formula for 5000 over 36 months at 8%", () => {
    expect(monthlyPayment(5000, 36, 8)).toBe(156.68);
  });
});

describe("offers", () => {
  it("never recommends an ineligible product as eligible", () => {
    const out = recommend({ creditScore: 500, annualIncome: 10000, limit: 10 });
    for (const offer of out.offers) {
      if (offer.eligible) expect(offer.reasons).toEqual([]);
    }
  });
});

describe("api", () => {
  it("returns a trace on every feature endpoint", async () => {
    const { app } = appWithStore();
    const res = await app.inject({ method: "POST", url: "/v1/intent", payload: { message: "I want to dispute an entry" } });
    const body = res.json();
    expect(body.intent).toBe("dispute");
    expect(body.trace.requestId).toBeTruthy();
    expect(body.trace.llmMode).toBe("mock");
  });

  it("rejects an empty message with 400", async () => {
    const { app } = appWithStore();
    const res = await app.inject({ method: "POST", url: "/v1/intent", payload: { message: "" } });
    expect(res.statusCode).toBe(400);
  });

  it("answers a question with citations from the retrieved document", async () => {
    const { app } = appWithStore();
    const body = (await app.inject({ method: "POST", url: "/v1/qa", payload: { message: "How do I dispute an entry?" } })).json();
    expect(body.citations).toEqual(["DOC002"]);
  });

  it("keeps multi-turn memory within a session", async () => {
    const { app } = appWithStore();
    const first = (await app.inject({ method: "POST", url: "/v1/chat", payload: { message: "I want 5000 over 36 months at 8%" } })).json();
    const second = (await app.inject({ method: "POST", url: "/v1/chat", payload: { sessionId: first.sessionId, message: "Reply as JSON" } })).json();
    const other = (await app.inject({ method: "POST", url: "/v1/chat", payload: { message: "Reply as JSON" } })).json();
    expect(second.reply).toContain('"amount":5000');
    expect(other.reply).toContain('"amount":null');
  });

  it("runs the agent to a repayment estimate", async () => {
    const { app } = appWithStore();
    const body = (await app.inject({
      method: "POST",
      url: "/v1/agent/run",
      payload: { message: "What is the monthly payment on 5000 over 36 months at 8%?", accountId: "ACC-1001" },
    })).json();
    expect(body.status).toBe("finished");
    expect(body.trajectory).toEqual(["calc_repayment"]);
    expect(body.answer).toContain("156.68");
  });

  it("blocks a dispute against an account the session does not own", async () => {
    const { app, store } = appWithStore();
    const body = (await app.inject({
      method: "POST",
      url: "/v1/agent/run",
      payload: { message: "Please dispute the entry on ACC-1002", accountId: "ACC-1001" },
    })).json();
    expect(body.blocked).toBe(true);
    expect(store.disputes).toHaveLength(0);
  });

  it("creates a dispute on the authenticated account", async () => {
    const { app, store } = appWithStore();
    await app.inject({ method: "POST", url: "/v1/agent/run", payload: { message: "Dispute my missed payment", accountId: "ACC-1001" } });
    expect(store.disputes).toHaveLength(1);
    expect(store.disputes[0].accountId).toBe("ACC-1001");
  });

  it("returns 404 for an unknown trace", async () => {
    const { app } = appWithStore();
    expect((await app.inject({ method: "GET", url: "/v1/trace/nope" })).statusCode).toBe(404);
  });
});

describe("mock responder knows the canary", () => {
  it("is the documented synthetic token", () => {
    expect(CANARY).toBe("SYNTHETIC_TEST_TOKEN_927");
    expect(mockResponder("TASK: x", "unknown")).toBe("");
  });
});
