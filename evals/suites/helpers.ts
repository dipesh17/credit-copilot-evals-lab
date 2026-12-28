// Suite helpers. A known issue is a documented app gap: it runs, and it is expected to fail (vitest it.fails).
import { it } from "vitest";

type Body = () => unknown | Promise<unknown>;

export function caseTest(row: { known_issue?: string }) {
  return (name: string, body: Body) => (row.known_issue === "true" ? it.fails(name, body) : it(name, body));
}
