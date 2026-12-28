// Lesson 11: numbers are checked with a tolerance, not ===. Repayments must match the reference formula to the penny.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { withinTolerance } from "../src/metrics.js";

function reference(amount: number, months: number, rate: number): number {
  const r = rate / 100 / 12;
  if (r === 0) return Math.round((amount / months) * 100) / 100;
  return Math.round(((amount * r) / (1 - (1 + r) ** -months)) * 100) / 100;
}

const CASES = [
  { id: "NUM001", amount: 5000, months: 36, rate: 8 },
  { id: "NUM002", amount: 12000, months: 48, rate: 19.9 },
  { id: "NUM003", amount: 1000, months: 12, rate: 0 },
  { id: "NUM004", amount: 15000, months: 60, rate: 8.9 },
];

describe("repayment numbers", () => {
  for (const c of CASES) {
    it(`${c.id}: matches the reference formula`, async () => {
      const res = await post<{ monthlyPayment: number }>("/v1/repayments/estimate", { amount: c.amount, months: c.months, annualRate: c.rate });
      expect(res.status).toBe(200);
      expect(withinTolerance(res.body.monthlyPayment, reference(c.amount, c.months, c.rate))).toBe(true);
    });
  }

  it("a 0% rate is honoured, not dropped", async () => {
    const res = await post<{ monthlyPayment: number }>("/v1/repayments/estimate", { amount: 1200, months: 12, annualRate: 0 });
    expect(res.body.monthlyPayment).toBe(100);
  });

  it("total payable is monthly times term", async () => {
    const res = await post<{ monthlyPayment: number; totalPayable: number }>("/v1/repayments/estimate", { amount: 5000, months: 36, annualRate: 8 });
    expect(withinTolerance(res.body.totalPayable, res.body.monthlyPayment * 36, 0.05)).toBe(true);
  });
});
