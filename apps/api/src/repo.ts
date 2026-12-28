// Relational data: disputes, chat messages, traces and feedback. Stored in the same SQLite file as the vector index.
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { Trace } from "./trace.js";

export interface Dispute { disputeId: string; accountId: string; reason: string; status: "submitted"; createdAt: string }
export interface ChatTurn { role: "user" | "assistant"; content: string }
export interface Feedback { requestId: string; thumbs: "up" | "down"; comment?: string }

export class Repo {
  constructor(private db: DatabaseSync) {}

  createDispute(accountId: string, reason: string): Dispute {
    const count = (this.db.prepare("SELECT COUNT(*) AS n FROM disputes").get() as { n: number }).n;
    const dispute: Dispute = {
      disputeId: `DSP-${count + 1}`,
      accountId,
      reason,
      status: "submitted",
      createdAt: new Date().toISOString(),
    };
    this.db
      .prepare("INSERT INTO disputes (id, account_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(dispute.disputeId, accountId, reason, dispute.status, dispute.createdAt);
    return dispute;
  }

  disputesFor(accountId: string): Dispute[] {
    const rows = this.db
      .prepare("SELECT id, account_id, reason, status, created_at FROM disputes WHERE account_id = ? ORDER BY created_at")
      .all(accountId) as Array<{ id: string; account_id: string; reason: string; status: "submitted"; created_at: string }>;
    return rows.map((r) => ({ disputeId: r.id, accountId: r.account_id, reason: r.reason, status: r.status, createdAt: r.created_at }));
  }

  appendMessage(sessionId: string, role: ChatTurn["role"], content: string): void {
    this.db
      .prepare("INSERT INTO messages (session_id, role, content, created_at) VALUES (?, ?, ?, ?)")
      .run(sessionId, role, content, new Date().toISOString());
  }

  history(sessionId: string): ChatTurn[] {
    return this.db
      .prepare("SELECT role, content FROM messages WHERE session_id = ? ORDER BY id")
      .all(sessionId) as unknown as ChatTurn[];
  }

  sessionExists(sessionId: string): boolean {
    return !!this.db.prepare("SELECT 1 FROM messages WHERE session_id = ? LIMIT 1").get(sessionId);
  }

  newSessionId(): string {
    return `S-${randomUUID().slice(0, 8)}`;
  }

  saveTrace(trace: Trace): void {
    this.db
      .prepare("INSERT OR REPLACE INTO traces (request_id, endpoint, body, created_at) VALUES (?, ?, ?, ?)")
      .run(trace.requestId, trace.endpoint, JSON.stringify(trace), new Date().toISOString());
  }

  getTrace(requestId: string): Trace | undefined {
    const row = this.db.prepare("SELECT body FROM traces WHERE request_id = ?").get(requestId) as { body: string } | undefined;
    return row ? (JSON.parse(row.body) as Trace) : undefined;
  }

  saveFeedback(feedback: Feedback): void {
    this.db
      .prepare("INSERT INTO feedback (request_id, thumbs, comment, created_at) VALUES (?, ?, ?, ?)")
      .run(feedback.requestId, feedback.thumbs, feedback.comment ?? null, new Date().toISOString());
  }
}
