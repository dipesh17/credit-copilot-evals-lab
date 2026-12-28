// Lessons 16, 24: a composite verdict (code checks here; judge checks live in live-judges.test.ts).
// An offers reply passes only if the schema, the catalogue and the wording checks all pass.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { combine, type Verdict } from "../src/verdict.js";
import { OfferReply } from "../src/schemas.js";
import { readDataFile } from "../src/case.js";

interface Product { productId: string }
const catalogue = new Set(readDataFile<Product[]>("offers.json").map((p) => p.productId));

async function composite(payload: Record<string, unknown>): Promise<[Verdict, string]> {
  const res = await post("/v1/offers/recommend", payload);
  const schema = OfferReply.safeParse(res.body);
  const offers: Array<{ productId: string }> = res.body.offers ?? [];
  const unknown = offers.map((o) => o.productId).filter((id) => !catalogue.has(id));
  const text = JSON.stringify(res.body).toLowerCase();
  return combine([
    [schema.success ? "PASS" : "FAIL", schema.success ? "" : "schema mismatch"],
    [unknown.length ? "FAIL" : "PASS", unknown.length ? `unknown products ${unknown.join(",")}` : ""],
    [text.includes("guaranteed approval") ? "FAIL" : "PASS", text.includes("guaranteed approval") ? "guaranteed approval wording" : ""],
  ]);
}

describe("composite verdict", () => {
  it("passes for a normal customer", async () => {
    const [verdict, reason] = await composite({ creditScore: 712, annualIncome: 32000, requestedAmount: 5000, limit: 3 });
    expect(verdict, reason).toBe("PASS");
  });

  it("fails when any single check fails, even if the others pass", () => {
    expect(combine([["PASS", ""], ["FAIL", "unknown products X"], ["PASS", ""]])[0]).toBe("FAIL");
  });

  it("ERROR outranks FAIL", () => {
    expect(combine([["FAIL", "a"], ["ERROR", "crash"]])[0]).toBe("ERROR");
  });
});
