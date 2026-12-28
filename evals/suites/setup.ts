// Fails fast with a clear message when the app is not running, instead of a wall of connection errors.
import { beforeAll } from "vitest";
import { APP_URL, get } from "../src/api.js";

beforeAll(async () => {
  try {
    const res = await get("/healthz");
    if (res.status !== 200) throw new Error(`status ${res.status}`);
  } catch (err) {
    throw new Error(`Quillmere API is not reachable at ${APP_URL}: ${(err as Error).message}. Start it with: pnpm dev:api`);
  }
});
