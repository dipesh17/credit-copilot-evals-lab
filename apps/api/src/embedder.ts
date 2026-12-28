// Turns text into vectors. Two providers:
//   hash   - deterministic feature hashing, offline and free. Default. Used by CI and tests.
//   openai - OpenAI embeddings API. Set EMBEDDING_PROVIDER=openai and OPENAI_API_KEY.
export interface Embedder {
  name: string;
  dim: number;
  embed(texts: string[]): Promise<Float32Array[]>;
}

const STOPWORDS = new Set(["a", "an", "and", "are", "by", "do", "for", "how", "i", "in", "is", "it", "my", "of", "on", "or", "the", "to", "what", "when", "why", "with", "can", "does", "from", "me", "you", "your"]);

// Light stemming so "disputes", "disputed" and "dispute" share a feature.
function stem(token: string): string {
  return token.replace(/(ing|ed|es|s)$/, "").replace(/(.)\1$/, "$1");
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(stem);
}

function fnv1a(input: string, seed: number): number {
  let h = 0x811c9dc5 ^ seed;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export class HashEmbedder implements Embedder {
  name = "hash-256";
  dim = 256;

  async embed(texts: string[]): Promise<Float32Array[]> {
    return texts.map((text) => {
      const vector = new Float32Array(this.dim);
      const tokens = tokenize(text);
      const features = [...tokens, ...tokens.slice(1).map((t, i) => `${tokens[i]}_${t}`)];
      for (const feature of features) {
        const index = fnv1a(feature, 0) % this.dim;
        const sign = fnv1a(feature, 1) & 1 ? 1 : -1;
        vector[index] += sign;
      }
      return normalise(vector);
    });
  }
}

export class OpenAIEmbedder implements Embedder {
  name: string;
  dim: number;

  constructor(private model = process.env.EMBEDDING_MODEL ?? "text-embedding-3-small", dim = 1536) {
    this.name = `openai:${this.model}`;
    this.dim = dim;
  }

  async embed(texts: string[]): Promise<Float32Array[]> {
    const key = process.env.OPENAI_API_KEY ?? process.env.OPEN_API_KEY;
    if (!key) throw new Error("OPENAI_API_KEY is not set");
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: this.model, input: texts }),
    });
    if (!res.ok) throw new Error(`OpenAI embeddings ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { data: Array<{ embedding: number[] }> };
    return data.data.map((d) => normalise(Float32Array.from(d.embedding)));
  }
}

export function createEmbedder(provider = process.env.EMBEDDING_PROVIDER ?? "hash"): Embedder {
  if (provider === "hash") return new HashEmbedder();
  if (provider === "openai") return new OpenAIEmbedder();
  throw new Error(`Unknown EMBEDDING_PROVIDER: ${provider}`);
}

function normalise(v: Float32Array): Float32Array {
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= norm;
  return v;
}
