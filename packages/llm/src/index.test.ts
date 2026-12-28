import { describe, expect, it } from "vitest";
import { ask, resolveMode } from "./index.js";

describe("llm adapter", () => {
  it("uses the mock responder in mock mode and passes the task label", async () => {
    const out = await ask("hello", { mode: "mock", task: "greet", mock: (p, t) => `${t}:${p}` });
    expect(out).toBe("greet:hello");
  });

  it("prepends the system prompt", async () => {
    const out = await ask("user", { mode: "mock", system: "SYS", mock: (p) => p });
    expect(out).toBe("SYS\n\nuser");
  });

  it("rejects an unknown mode", () => {
    expect(() => resolveMode("bogus" as never)).toThrow(/Unknown LLM_MODE/);
  });
});
