// Retrieval-augmented generation: embed the question, fetch the closest chunks from the vector index,
// and only answer from them. If nothing is close enough, the app says so instead of guessing.
import type { Hit, VectorStore } from "./vector.js";

export const MIN_SIMILARITY = Number(process.env.RAG_MIN_SIMILARITY ?? 0.15);

export interface Retrieval {
  hits: Hit[];
  // Chunks that clear the threshold. These are what the model sees.
  context: Hit[];
}

export async function retrieve(vectors: VectorStore, query: string, accountId: string | undefined, k = 3): Promise<Retrieval> {
  const owners = ["public", ...(accountId ? [accountId] : [])];
  const hits = await vectors.search(query, owners, k);
  return { hits, context: hits.filter((h) => h.similarity >= MIN_SIMILARITY) };
}

// The model sees each document once, with its id, so citations can point back to it.
export function contextDocuments(context: Hit[]): Array<{ id: string; title: string; text: string }> {
  const seen = new Map<string, { id: string; title: string; text: string }>();
  for (const hit of context) {
    const existing = seen.get(hit.documentId);
    if (existing) existing.text += ` ${hit.text}`;
    else seen.set(hit.documentId, { id: hit.documentId, title: hit.title, text: hit.text });
  }
  return [...seen.values()];
}

export const NOT_FOUND_REPLY = "I could not find that in our help centre or your documents. Please contact support for help.";
