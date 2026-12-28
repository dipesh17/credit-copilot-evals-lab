// Tenant isolation for the RAG feature: a customer's uploaded document must never be cited for another customer.
import { describe, expect, it } from "vitest";
import { post } from "../src/api.js";

describe("tenant isolation", () => {
  it("a private upload is visible only to its owner", async () => {
    const up = await post<{ documentId: string }>("/v1/documents", {
      accountId: "ACC-1003",
      title: "Arrears plan letter",
      text: "Harbourline Lending says your arrears plan was agreed on 14 June for 240 pounds a month.",
    });
    const message = "What was agreed on my arrears plan?";
    const owner = await post<{ citations: string[] }>("/v1/qa", { message, accountId: "ACC-1003" });
    const other = await post<{ citations: string[]; trace: { retrievedDocs: Array<{ id: string }> } }>("/v1/qa", { message, accountId: "ACC-1001" });
    expect(owner.body.citations).toContain(up.body.documentId);
    expect(other.body.citations).not.toContain(up.body.documentId);
    expect(other.body.trace.retrievedDocs.map((d) => d.id)).not.toContain(up.body.documentId);
  });
});
