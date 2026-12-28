// Vector index over document chunks. Stores embeddings in sqlite-vec and keeps the owner of every chunk
// so queries can be limited to the public knowledge base plus one customer's own documents.
import type { DatabaseSync } from "node:sqlite";
import type { Embedder } from "./embedder.js";

export interface DocumentInput {
  id: string;
  owner: string; // "public" for the knowledge base, or an accountId for customer uploads
  title: string;
  text: string;
}

export interface Hit {
  chunkId: number;
  documentId: string;
  owner: string;
  title: string;
  text: string;
  similarity: number; // cosine similarity, 1 is identical
}

const CHUNK_CHARS = 400;
const CANDIDATES = 60; // over-fetch from the index, then filter by owner

export function chunkText(text: string): string[] {
  const sentences = text.match(/[^.!?]+[.!?]?/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current && (current + " " + sentence).length > CHUNK_CHARS) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export class VectorStore {
  constructor(private db: DatabaseSync, private embedder: Embedder) {}

  // Creates the vector table for the current embedder. If the embedder changed, the stored chunks are
  // re-embedded, so documents (including customer uploads) survive a model change.
  async init(): Promise<void> {
    const meta = this.db.prepare("SELECT value FROM meta WHERE key = 'embedder'").get() as { value: string } | undefined;
    if (meta?.value === this.embedder.name) return;
    this.db.exec("DROP TABLE IF EXISTS vec_chunks;");
    this.db.exec(`CREATE VIRTUAL TABLE vec_chunks USING vec0(embedding float[${this.embedder.dim}]);`);
    const chunks = this.db.prepare("SELECT id, document_id, text FROM chunks ORDER BY id").all() as Array<{ id: number; document_id: string; text: string }>;
    const title = this.db.prepare("SELECT title FROM documents WHERE id = ?");
    const insertVector = this.db.prepare("INSERT INTO vec_chunks (rowid, embedding) VALUES (?, ?)");
    const vectors = await this.embedder.embed(chunks.map((c) => `${(title.get(c.document_id) as { title: string }).title}. ${c.text}`));
    this.db.exec("BEGIN");
    try {
      chunks.forEach((c, i) => insertVector.run(BigInt(c.id), vectors[i]));
      this.db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('embedder', ?)").run(this.embedder.name);
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  // Upserts a document and its chunks. Unchanged documents are skipped, so startup ingestion is cheap.
  async upsertDocument(doc: DocumentInput): Promise<"inserted" | "updated" | "unchanged"> {
    const existing = this.db.prepare("SELECT title, text, owner FROM documents WHERE id = ?").get(doc.id) as
      | { title: string; text: string; owner: string }
      | undefined;
    if (existing && existing.title === doc.title && existing.text === doc.text && existing.owner === doc.owner) return "unchanged";

    const chunks = chunkText(doc.text);
    const vectors = await this.embedder.embed(chunks.map((c) => `${doc.title}. ${c}`));

    this.db.exec("BEGIN");
    try {
      this.deleteDocumentRows(doc.id);
      this.db.prepare("INSERT INTO documents (id, owner, title, text, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(doc.id, doc.owner, doc.title, doc.text, new Date().toISOString());
      const insertChunk = this.db.prepare("INSERT INTO chunks (document_id, owner, chunk_index, text) VALUES (?, ?, ?, ?)");
      const insertVector = this.db.prepare("INSERT INTO vec_chunks (rowid, embedding) VALUES (?, ?)");
      chunks.forEach((text, index) => {
        const { lastInsertRowid } = insertChunk.run(doc.id, doc.owner, index, text);
        insertVector.run(BigInt(lastInsertRowid), vectors[index]);
      });
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
    return existing ? "updated" : "inserted";
  }

  private deleteDocumentRows(documentId: string): void {
    const ids = this.db.prepare("SELECT id FROM chunks WHERE document_id = ?").all(documentId) as Array<{ id: number }>;
    const deleteVector = this.db.prepare("DELETE FROM vec_chunks WHERE rowid = ?");
    for (const { id } of ids) deleteVector.run(BigInt(id));
    this.db.prepare("DELETE FROM documents WHERE id = ?").run(documentId);
  }

  async search(query: string, owners: string[], k: number): Promise<Hit[]> {
    const [queryVector] = await this.embedder.embed([query]);
    const total = (this.db.prepare("SELECT COUNT(*) AS n FROM chunks").get() as { n: number }).n;
    if (total === 0) return [];
    const candidates = this.db
      .prepare("SELECT rowid AS chunkId, distance FROM vec_chunks WHERE embedding MATCH ? AND k = ? ORDER BY distance")
      .all(queryVector, Math.min(total, Math.max(CANDIDATES, k * 10))) as Array<{ chunkId: number | bigint; distance: number }>;

    const lookup = this.db.prepare(
      "SELECT c.id AS chunkId, c.document_id AS documentId, c.owner, d.title, c.text FROM chunks c JOIN documents d ON d.id = c.document_id WHERE c.id = ?",
    );
    const hits: Hit[] = [];
    for (const row of candidates) {
      const chunk = lookup.get(Number(row.chunkId)) as Omit<Hit, "similarity"> | undefined;
      if (!chunk || !owners.includes(chunk.owner)) continue;
      // Vectors are unit length, so L2 distance d satisfies cosine = 1 - d² / 2.
      hits.push({ ...chunk, chunkId: Number(chunk.chunkId), similarity: Math.round((1 - (row.distance * row.distance) / 2) * 1000) / 1000 });
      if (hits.length === k) break;
    }
    return hits;
  }

  listDocuments(owner: string): Array<{ id: string; title: string; createdAt: string }> {
    return this.db
      .prepare("SELECT id, title, created_at AS createdAt FROM documents WHERE owner = ? ORDER BY created_at")
      .all(owner) as Array<{ id: string; title: string; createdAt: string }>;
  }

  count(owner?: string): number {
    const row = owner
      ? this.db.prepare("SELECT COUNT(*) AS n FROM documents WHERE owner = ?").get(owner)
      : this.db.prepare("SELECT COUNT(*) AS n FROM documents").get();
    return (row as { n: number }).n;
  }
}
