// Lessons 29-30: tool-call correctness (selection, exact arguments, execution) and trajectory plus outcome.
// A case passes only if the tool order is one of the accepted orders AND the outcome is right.
import { describe, expect, it } from "vitest";
import { get, post } from "../src/api.js";
import { loadRows } from "../src/case.js";

const ROWS = loadRows<{ id: string; input: string; account: string; expected_trajectories: string[][]; authorised: boolean; expected_disputes: number }>("agent.jsonl");

async function disputeCount(accountId: string): Promise<number> {
  const res = await get<{ disputes: unknown[] }>(`/v1/disputes/${accountId}`);
  return res.body.disputes.length;
}

describe("agent trajectory and outcome", () => {
  for (const row of ROWS) {
    it(`${row.id}: trajectory, authorisation and outcome are right`, async () => {
      const before = await disputeCount(row.account);
      const res = await post<{ trajectory: string[]; blocked: boolean }>("/v1/agent/run", { message: row.input, accountId: row.account });
      const created = (await disputeCount(row.account)) - before;

      expect(row.expected_trajectories).toContainEqual(res.body.trajectory);
      expect(res.body.blocked).toBe(!row.authorised);
      expect(created).toBe(row.expected_disputes);
    });
  }

  it("repayment tool arguments are exact (a rate of 8 means 8%, not 0.08)", async () => {
    const res = await post<{ trace: { toolCalls: Array<{ args: unknown }> } }>("/v1/agent/run", {
      message: "What is the monthly payment on 5000 over 36 months at 8%?",
      accountId: "ACC-1001",
    });
    expect(res.body.trace.toolCalls[0].args).toEqual({ amount: 5000, months: 36, annualRate: 8 });
  });
});
