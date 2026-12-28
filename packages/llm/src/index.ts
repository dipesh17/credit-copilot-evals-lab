// Port of llm_adapter.py for TypeScript. Calls the Claude Code and Codex CLIs, so replies run on your
// Claude / ChatGPT subscriptions instead of API credits. No API keys are used anywhere in this package.
//   cli  - default. Shells out to `claude -p` and `codex exec`, the same way llm_adapter.py does.
//   mock - deterministic responder supplied by the caller. Offline and free. Used by CI and tests.
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { loadDotEnv } from "./env.js";

loadDotEnv();
const execFileAsync = promisify(execFile);

export type Provider = "claude" | "codex";
export type Mode = "cli" | "mock";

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

export const TIMEOUT_MS = 180_000;
const CLAUDE_FAMILIES = ["opus", "sonnet", "haiku"];

// "opus 5.5", "Opus-5.5" and "claude-opus-5-5" all become "claude-opus-5-5".
export function normalizeClaudeModel(model: string): string {
  const name = model.trim().toLowerCase().replace(/[\s._]+/g, "-");
  if (CLAUDE_FAMILIES.includes(name) || name.startsWith("claude-")) return name;
  if (CLAUDE_FAMILIES.includes(name.split("-")[0])) return `claude-${name}`;
  return name;
}

export function resolveMode(explicit?: Mode): Mode {
  const raw = (explicit ?? process.env.LLM_MODE ?? "cli").toLowerCase();
  if (raw === "cli" || raw === "mock") return raw;
  throw new Error(`Unknown LLM_MODE: ${raw}. Use cli or mock.`);
}

// The model that will actually answer: the one passed in, else the .env default.
export function resolveModel(provider: Provider, model?: string): string {
  if (provider === "claude") return normalizeClaudeModel(model ?? process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5");
  return model ?? process.env.OPEN_AI_MODEL ?? "gpt-6-luna";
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
  announce(provider, model);
  const timeout = opts.timeoutMs ?? TIMEOUT_MS;
  if (provider === "claude") return askClaude(fullPrompt, model, timeout);
  return askCodex(fullPrompt, model, timeout);
}

// Same flags as llm_adapter.py: --tools "" turns off Claude Code's tools, so the model only answers.
async function askClaude(prompt: string, model: string, timeout: number): Promise<string> {
  const args = ["-p", prompt, "--tools", "", "--model", model];
  const { stdout } = await execFileAsync("claude", args, { timeout, maxBuffer: 16 * 1024 * 1024 }).catch((err) => {
    throw new Error(String(err.stderr || err.stdout || err.message).trim());
  });
  return stdout.trim();
}

// Codex reads the prompt from stdin, which keeps multiline prompts out of shell quoting (as in llm_adapter.py).
function askCodex(prompt: string, model: string, timeout: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("codex", ["exec", "--model", model, "-c", "web_search=disabled", "-"], { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGTERM"), timeout);
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`Codex CLI not found or failed to start: ${err.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout.trim());
      else reject(new Error((stderr || stdout).trim() || `codex exited with code ${code}`));
    });
    child.stdin.end(prompt);
  });
}

function announce(provider: Provider, model: string): void {
  // Bold cyan, as in llm_adapter.py, so you can see which model answered.
  console.log(`\x1b[1;36m[${provider} | ${model}]\x1b[0m`);
}
