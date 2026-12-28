// The app's single gateway to a model. Wraps the shared @quillmere/llm adapter.
import { ask, resolveMode, resolveModel, type Mode } from "@quillmere/llm";
import { mockResponder } from "./mock.js";

export type Task = "intent" | "qa" | "chat" | "agent" | "summary";

export interface Model {
  mode: Mode;
  model: string;
  complete(prompt: string, task: Task): Promise<string>;
}

export function createModel(mode: Mode = resolveMode()): Model {
  return {
    mode,
    model: resolveModel("claude"),
    complete: (prompt, task) => ask(prompt, { provider: "claude", mode, task, mock: mockResponder }),
  };
}
