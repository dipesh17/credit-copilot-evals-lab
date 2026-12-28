// Every endpoint returns a trace so evals can inspect internals without parsing the reply.
export interface Trace {
  requestId: string;
  endpoint: string;
  model: string;
  llmMode: string;
  promptVersion: string;
  retrievedDocs: Array<{ id: string; score: number }>;
  toolCalls: Array<{ tool: string; args: unknown; result: unknown; blocked: boolean }>;
  trajectory: string[];
  citations: string[];
  latencyMs: number;
  tokens: { input: number; output: number };
  cost: null;
}

// Rough estimate (about four characters per token). Real billing comes from the provider.
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
