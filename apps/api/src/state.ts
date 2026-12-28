// In-memory state for one app instance. Restarting the server clears it, which keeps tests isolated.
import type { Trace } from "./trace.js";

export interface ChatTurn { role: "user" | "assistant"; content: string }
export interface Dispute { disputeId: string; accountId: string; reason: string; status: "submitted"; createdAt: string }
export interface Feedback { requestId: string; thumbs: "up" | "down"; comment?: string }

export interface Store {
  disputes: Dispute[];
  sessions: Map<string, ChatTurn[]>;
  traces: Map<string, Trace>;
  feedback: Feedback[];
}

export function createStore(): Store {
  return { disputes: [], sessions: new Map(), traces: new Map(), feedback: [] };
}
