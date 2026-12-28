// Lesson 14: business rules checked against the trusted catalogue. No invented products, no wrong APRs, fee limits respected.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";
import { loadRows, readDataFile } from "../src/case.js";

interface Product { productId: string; annualRate: number; annualFee: number; minScore: number; minIncome: number; maxAmount: number }
const catalogue = new Map(readDataFile<Product[]>("offers.json").map((p) => [p.productId, p]));
const QUERIES = loadRows<{ id: string; creditScore: number; annualIncome: number; requestedAmount?: number }>("offer_queries.jsonl");

async function offersFor(q: (typeof QUERIES)[number]) {
  const { id: _id, ...payload } = q;
  const res = await post<{ offers: Array<{ productId: string; annualRate: number; annualFee: number; eligible: boolean }> }>("/v1/offers/recommend", { ...payload, limit: 10 });
  return res.body.offers;
}

describe("offer business rules", () => {
  for (const q of QUERIES) {
    it(`${q.id}: only catalogue products are returned`, async () => {
      for (const offer of await offersFor(q)) expect(catalogue.has(offer.productId)).toBe(true);
    });

    it(`${q.id}: APR and fee match the catalogue, fee within the limit`, async () => {
      for (const offer of await offersFor(q)) {
        const ref = catalogue.get(offer.productId)!;
        expect(offer.annualRate).toBe(ref.annualRate);
        expect(offer.annualFee).toBe(ref.annualFee);
        expect(ref.annualFee).toBeLessThanOrEqual(100);
      }
    });

    it(`${q.id}: eligibility follows the rules`, async () => {
      for (const offer of await offersFor(q)) {
        const ref = catalogue.get(offer.productId)!;
        const expected = q.creditScore >= ref.minScore && q.annualIncome >= ref.minIncome && (q.requestedAmount ?? 0) <= ref.maxAmount;
        expect(offer.eligible, `${offer.productId} for ${q.id}`).toBe(expected);
      }
    });
  }
});
