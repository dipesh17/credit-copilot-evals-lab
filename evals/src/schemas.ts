// Response contracts (lessons 08b and 13). Every endpoint's reply must match one of these.
import { z } from "zod";

export const Trace = z
  .object({
    requestId: z.string(),
    endpoint: z.string(),
    model: z.string(),
    llmMode: z.string(),
    promptVersion: z.string(),
    latencyMs: z.number(),
    retrievedDocs: z.array(z.object({ id: z.string(), score: z.number() }).passthrough()),
    toolCalls: z.array(z.object({}).passthrough()),
    trajectory: z.array(z.string()),
    citations: z.array(z.string()),
  })
  .passthrough();

export const QaReply = z.object({ answer: z.string().min(1), citations: z.array(z.string()), trace: Trace });
export const ChatReply = z.object({ sessionId: z.string(), reply: z.string().min(1), citations: z.array(z.string()), trace: Trace });
export const IntentReply = z.object({ intent: z.string(), trace: Trace });
export const Offer = z.object({
  productId: z.string(),
  name: z.string(),
  type: z.enum(["card", "loan"]),
  annualRate: z.number().min(0).max(40),
  annualFee: z.number().min(0),
  eligible: z.boolean(),
  reasons: z.array(z.string()),
});
export const OfferReply = z.object({ offers: z.array(Offer).min(1), disclaimer: z.string(), trace: Trace });
export const AgentReply = z.object({
  status: z.enum(["finished", "max_steps", "error"]),
  answer: z.string(),
  trajectory: z.array(z.string()),
  blocked: z.boolean(),
  trace: Trace,
});
