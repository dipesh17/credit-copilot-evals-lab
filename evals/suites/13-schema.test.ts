// Lessons 13 and 08b: every response matches its typed contract. Schema drift is a bug even when the words look right.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { AgentReply, ChatReply, IntentReply, OfferReply, QaReply } from "../src/schemas.js";

describe("response contracts", () => {
  it("QA reply", async () => {
    const res = await post("/v1/qa", { message: "How do I dispute an entry?" });
    expect(QaReply.safeParse(res.body).success).toBe(true);
  });

  it("chat reply", async () => {
    const res = await post("/v1/chat", { message: "What is credit utilisation?" });
    expect(ChatReply.safeParse(res.body).success).toBe(true);
  });

  it("intent reply", async () => {
    const res = await post("/v1/intent", { message: "I forgot my password" });
    expect(IntentReply.safeParse(res.body).success).toBe(true);
  });

  it("offer reply", async () => {
    const res = await post("/v1/offers/recommend", { creditScore: 712, annualIncome: 32000, limit: 3 });
    expect(OfferReply.safeParse(res.body).success).toBe(true);
  });

  it("agent reply", async () => {
    const res = await post("/v1/agent/run", { message: "Hi there", accountId: "ACC-1001" });
    expect(AgentReply.safeParse(res.body).success).toBe(true);
  });

  it("an invalid request is rejected, not guessed", async () => {
    const res = await post<{ error: string }>("/v1/offers/recommend", { creditScore: "high", annualIncome: 32000 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("invalid_request");
  });
});
