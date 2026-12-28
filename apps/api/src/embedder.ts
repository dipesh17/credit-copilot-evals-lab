// Turns text into vectors. Two providers, neither needs an API key:
//   local - all-MiniLM-L6-v2 running in Node through transformers.js. Default. Semantic matching.
//   hash  - deterministic feature hashing. Fully offline, no download. Used by CI and unit tests.
import { pipeline } from "@huggingface/transformers";

// The library type is too deep for TypeScript to check, so the one call we make is described here.
type Extract = (texts: string[], options: Record<string, unknown>) => Promise<{ data: Float32Array }>;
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

// Local sentence embeddings (all-MiniLM-L6-v2). No API key and no network after the first download.
export class LocalEmbedder implements Embedder {
  name = "local:all-MiniLM-L6-v2";
  dim = 384;
  private extractor: Promise<Extract> | undefined;

  private load(): Promise<Extract> {
    this.extractor ??= pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", { dtype: "fp32" }) as unknown as Promise<Extract>;
    return this.extractor;
  }

  async embed(texts: string[]): Promise<Float32Array[]> {
    const extractor = await this.load();
    const output = await extractor(texts, { pooling: "mean", normalize: true });
    return texts.map((_, i) => Float32Array.from(output.data.slice(i * this.dim, (i + 1) * this.dim) as Float32Array));
  }
}

export function createEmbedder(provider = process.env.EMBEDDING_PROVIDER ?? "local"): Embedder {
  if (provider === "local") return new LocalEmbedder();
  if (provider === "hash") return new HashEmbedder();
  throw new Error(`Unknown EMBEDDING_PROVIDER: ${provider}. Use local or hash.`);
}

function normalise(v: Float32Array): Float32Array {
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= norm;
  return v;
}
