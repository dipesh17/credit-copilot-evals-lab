export type Band = "Poor" | "Fair" | "Good" | "Very good" | "Excellent";

// Quillmere Score bands, matching knowledge_base DOC001.
export function scoreBand(score: number): Band {
  if (score >= 900) return "Excellent";
  if (score >= 800) return "Very good";
  if (score >= 650) return "Good";
  if (score >= 500) return "Fair";
  return "Poor";
}
