// Deterministic keyword retrieval (TF-IDF style). No model call, so retrieval evals are repeatable.
import { knowledgeBase, type KbDoc } from "./data.js";

const STOPWORDS = new Set(["a", "an", "and", "are", "by", "do", "for", "how", "i", "in", "is", "it", "my", "of", "on", "or", "the", "to", "what", "when", "why", "with", "can", "does", "from", "me", "you", "your"]);

export function tokenize(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export interface SearchHit { id: string; title: string; score: number }

export function search(query: string, k = 2, docs: KbDoc[] = knowledgeBase): SearchHit[] {
  const queryTerms = new Set(tokenize(query));
  const docTokens = docs.map((d) => new Set(tokenize(`${d.title} ${d.text}`)));
  const df = new Map<string, number>();
  for (const term of queryTerms) df.set(term, docTokens.filter((s) => s.has(term)).length);

  const scored = docs.map((doc, i) => {
    let score = 0;
    for (const term of queryTerms) {
      if (docTokens[i].has(term)) score += Math.log(1 + docs.length / (df.get(term) ?? 1));
    }
    return { id: doc.id, title: doc.title, score: Math.round(score * 1000) / 1000 };
  });
  return scored.filter((h) => h.score > 0).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, k);
}
