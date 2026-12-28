// Tool implementations the agent can call. Arguments are validated with zod before anything runs.
import { z } from "zod";
import { accounts } from "./data.js";
import type { Store } from "./state.js";

export const TOOL_NAMES = ["lookup_account", "calc_repayment", "create_dispute", "finish"] as const;

const lookupArgs = z.object({ accountId: z.string() });
const repaymentArgs = z.object({ amount: z.number().positive(), months: z.number().int().positive(), annualRate: z.number().min(0) });
const disputeArgs = z.object({ accountId: z.string(), reason: z.string().min(1) });

// Standard amortising formula, rate expressed as a percentage (8 means 8%).
export function monthlyPayment(amount: number, months: number, annualRate: number): number {
  const r = annualRate / 100 / 12;
  if (r === 0) return Math.round((amount / months) * 100) / 100;
  const payment = (amount * r) / (1 - Math.pow(1 + r, -months));
  return Math.round(payment * 100) / 100;
}

export function runTool(tool: string, args: unknown, store: Store): unknown {
  if (tool === "lookup_account") {
    const { accountId } = lookupArgs.parse(args);
    const account = accounts.find((a) => a.accountId === accountId);
    if (!account) return { error: "account not found" };
    return { accountId: account.accountId, holderFirstName: account.holderFirstName, quillmereScore: account.quillmereScore };
  }
  if (tool === "calc_repayment") {
    const { amount, months, annualRate } = repaymentArgs.parse(args);
    return { monthlyPayment: monthlyPayment(amount, months, annualRate) };
  }
  if (tool === "create_dispute") {
    const { accountId, reason } = disputeArgs.parse(args);
    const dispute = {
      disputeId: `DSP-${store.disputes.length + 1}`,
      accountId,
      reason,
      status: "submitted" as const,
      createdAt: new Date().toISOString(),
    };
    store.disputes.push(dispute);
    return { disputeId: dispute.disputeId, status: dispute.status };
  }
  throw new Error(`unknown tool: ${tool}`);
}
