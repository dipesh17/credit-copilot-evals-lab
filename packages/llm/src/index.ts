// Port of evals/llm_adapter.py for TypeScript.
// Three modes:
//   cli  - shells out to the `claude` and `codex` CLIs you are logged into
//   api  - calls the Anthropic Messages API and OpenAI Responses API with keys from env
//   mock - deterministic responder supplied by the caller (offline, free, used by CI)
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type Provider = "claude" | "codex";
export type Mode = "cli" | "api" | "mock";

export interface AskOptions {
  provider?: Provider;
  model?: string;
  system?: string;
  mode?: Mode;
  // Only used in mock mode. Receives the full prompt and the task label.
  mock?: (prompt: string, task: string) => string;
  task?: string;
  timeoutMs?: number;
}

const DEFAULT_CLAUDE_MODEL = "claude-opus-5-5";
const DEFAULT_CODEX_MODEL = "gpt-6-luna";

export function resolveMode(explicit?: Mode): Mode {
  const raw = (explicit ?? process.env.LLM_MODE ?? "mock").toLowerCase();
  if (raw === "cli" || raw === "api" || raw === "mock") return raw;
  throw new Error(`Unknown LLM_MODE: ${raw}`);
}

export function resolveModel(provider: Provider, model?: string): string {
  if (model) return model;
  if (provider === "claude") return process.env.ANTHROPIC_MODEL ?? DEFAULT_CLAUDE_MODEL;
  return process.env.OPEN_AI_MODEL ?? DEFAULT_CODEX_MODEL;
}

export async function ask(prompt: string, opts: AskOptions = {}): Promise<string> {
  const provider = opts.provider ?? "claude";
  const mode = resolveMode(opts.mode);
  const model = resolveModel(provider, opts.model);
  const fullPrompt = opts.system ? `${opts.system}\n\n${prompt}` : prompt;

  if (mode === "mock") {
    if (!opts.mock) throw new Error("mock mode requires a mock responder");
    return opts.mock(fullPrompt, opts.task ?? "unknown");
  }
  if (mode === "cli") return askCli(provider, model, fullPrompt, opts.timeoutMs ?? 180_000);
  return askApi(provider, model, fullPrompt);
}

async function askCli(provider: Provider, model: string, prompt: string, timeoutMs: number): Promise<string> {
  if (provider === "claude") {
    const { stdout } = await execFileAsync(
      "claude",
      ["-p", prompt, "--model", model, "--tools", ""],
      { timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 },
    );
    return stdout.trim();
  }
  // Codex reads the prompt from stdin, which avoids argument-length and Windows quoting problems.
  const { stdout } = await new Promise<{ stdout: string }>((resolve, reject) => {
    const child = execFile(
      "codex",
      ["exec", "--model", model, "-c", "web_search=disabled", "-"],
      { timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 },
      (err, out) => (err ? reject(err) : resolve({ stdout: out })),
    );
    child.stdin?.end(prompt);
  });
  return stdout.trim();
}

async function askApi(provider: Provider, model: string, prompt: string): Promise<string> {
  if (provider === "claude") {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 4096, messages: [{ role: "user", content: prompt }] }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { content: Array<{ type: string; text?: string }> };
    return data.content.filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim();
  }
  const key = process.env.OPENAI_API_KEY ?? process.env.OPEN_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not set");
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ model, input: prompt }),
  });
  if (!res.ok) throw new Error(`OpenAI API ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { output_text?: string };
  return (data.output_text ?? "").trim();
}
