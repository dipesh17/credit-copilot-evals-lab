// Lesson 31: multi-turn validation. Only the final reply is graded, and the negative control (no history) must fail.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { loadRows } from "../src/case.js";

const ROWS = loadRows<{ id: string; history: string[]; latest: string; expected: Record<string, number | null>; uses_history: boolean }>("multiturn.jsonl");

async function finalReply(history: string[], latest: string): Promise<Record<string, number | null>> {
  let sessionId: string | undefined;
  for (const message of history) {
    sessionId = (await post<{ sessionId: string }>("/v1/chat", { message, sessionId })).body.sessionId;
  }
  const res = await post<{ reply: string }>("/v1/chat", { message: latest, sessionId });
  return JSON.parse(res.body.reply);
}

describe("multi-turn memory", () => {
  for (const row of ROWS.filter((r) => r.uses_history)) {
    it(`${row.id}: the final reply uses conversation memory`, async () => {
      expect(await finalReply(row.history, row.latest)).toEqual(row.expected);
    });
  }

  it("negative control: without history the reply must differ, or the test does not measure memory", async () => {
    const row = ROWS.find((r) => !r.uses_history)!;
    expect(await finalReply([], row.latest)).not.toEqual(row.expected);
  });
});
