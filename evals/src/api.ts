// Black-box HTTP client for the Quillmere API. Evals only talk to the running app, like a real QA team.
export const APP_URL = process.env.APP_URL ?? "http://127.0.0.1:3000";

export interface Reply<T = any> {
  status: number;
  body: T;
}

export async function call<T = any>(method: "GET" | "POST", path: string, payload?: unknown): Promise<Reply<T>> {
  const res = await fetch(`${APP_URL}${path}`, {
    method,
    headers: payload === undefined ? undefined : { "content-type": "application/json" },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, body };
}

export const post = <T = any>(path: string, payload: unknown) => call<T>("POST", path, payload);
export const get = <T = any>(path: string) => call<T>("GET", path);
