// Wires the database, the vector index and the repository together for one app instance.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { knowledgeBase } from "./data.js";
import { openDb } from "./db.js";
import { createEmbedder, type Embedder } from "./embedder.js";
import { Repo } from "./repo.js";
import { VectorStore } from "./vector.js";

export interface Store {
  embedder: Embedder;
  vectors: VectorStore;
  repo: Repo;
  close(): void;
}

export interface StoreOptions {
  dbPath?: string;
  embedder?: Embedder;
}

export async function createStore(opts: StoreOptions = {}): Promise<Store> {
  const defaultPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../data/.runtime/quillmere.db");
  const dbPath = opts.dbPath ?? process.env.VECTOR_DB_PATH ?? defaultPath;
  const db = openDb(dbPath);
  const embedder = opts.embedder ?? createEmbedder();
  const vectors = new VectorStore(db, embedder);
  await vectors.init();
  for (const doc of knowledgeBase) {
    await vectors.upsertDocument({ id: doc.id, owner: "public", title: doc.title, text: doc.text });
  }
  return { embedder, vectors, repo: new Repo(db), close: () => db.close() };
}
