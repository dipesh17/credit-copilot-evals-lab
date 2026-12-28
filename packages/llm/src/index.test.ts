import { afterEach, describe, expect, it } from "vitest";
import { ask, normalizeClaudeModel, resolveMode, resolveModel } from "./index.js";

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
});

describe("llm adapter", () => {
  it("uses the mock responder in mock mode and passes the task label", async () => {
    const out = await ask("hello", { mode: "mock", task: "greet", mock: (p, t) => `${t}:${p}` });
    expect(out).toBe("greet:hello");
  });

  it("prepends the system prompt", async () => {
    const out = await ask("user", { mode: "mock", system: "SYS", mock: (p) => p });
    expect(out).toBe("SYS\n\nuser");
  });

  it("defaults to the CLI, never to mock", () => {
    delete process.env.LLM_MODE;
    expect(resolveMode()).toBe("cli");
  });

  it("rejects API mode, because the project does not use API keys", () => {
    expect(() => resolveMode("api" as never)).toThrow(/Unknown LLM_MODE/);
  });

  it("normalises Claude model names the way llm_adapter.py does", () => {
    expect(normalizeClaudeModel("opus 5.5")).toBe("claude-opus-5-5");
    expect(normalizeClaudeModel("Opus-5.5")).toBe("claude-opus-5-5");
    expect(normalizeClaudeModel("claude-opus-5-5")).toBe("claude-opus-5-5");
  });

  it("takes model defaults from the environment", () => {
    process.env.ANTHROPIC_MODEL = "claude-opus-5-5";
    process.env.OPEN_AI_MODEL = "gpt-6-luna";
    expect(resolveModel("claude")).toBe("claude-opus-5-5");
    expect(resolveModel("codex")).toBe("gpt-6-luna");
  });
});
