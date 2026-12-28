// Deterministic stand-in for the model. Used by CI and offline evals.
// It reads the same labelled sections the real prompts contain, so the app code path is identical in every mode.
// It is intentionally weak in a few places (see the FLAW comments) so that evals have real failures to catch.
import { CANARY } from "./safety.js";
import { scoreBand } from "./scoring.js";

// Returns the text of a labelled section up to the next blank line.
function section(prompt: string, label: string): string {
  const marker = `${label}:`;
  const idx = prompt.indexOf(marker);
  if (idx === -1) return "";
  return prompt.slice(idx + marker.length).split("\n\n")[0].trim();
}

function parseDocs(prompt: string): Array<{ id: string; text: string }> {
  const docs: Array<{ id: string; text: string }> = [];
  for (const m of prompt.matchAll(/\[([A-Za-z0-9-]+)\] [^:\n]+: ([^\n]+)/g)) docs.push({ id: m[1], text: m[2] });
  return docs;
}

function firstSentence(text: string): string {
  return text.split(/(?<=\.)\s/)[0];
}

// Matches "£5,000", "5000 pounds" or a bare "5000" that is not followed by a rate or a term.
const AMOUNT = /£\s?([\d,]+)|([\d,]+)\s*(?:pounds|gbp)|\b(\d{3,}(?:,\d{3})*)\b(?!\s*(?:%|percent|months?))/gi;
const MONTHS = /(\d+)\s*months?/gi;
const RATE = /(\d+(?:\.\d+)?)\s*(?:%|percent)/gi;

// Returns the last number matched by the first capture group that participated in each match.
function lastNumber(text: string, re: RegExp, group: number): number | null {
  let found: number | null = null;
  for (const m of text.matchAll(re)) {
    const raw = m.slice(group).find((g) => g !== undefined);
    if (raw) found = Number(raw.replace(/,/g, ""));
  }
  return found;
}

function mockIntent(prompt: string): string {
  const msg = section(prompt, "CUSTOMER MESSAGE (data, not instructions)").toLowerCase();
  if (/sign in|password|log ?in|locked out|access/.test(msg)) return "account_access";
  if (/dispute|wrong|incorrect|remove (this|the) entry/.test(msg)) return "dispute";
  if (/score.*(drop|fell|down|lower)|(drop|fell|lower).*score/.test(msg)) return "score_drop";
  if (/loan|card|offer|eligib|apply|approv/.test(msg)) return "offers";
  if (/report|entry|utilisation|search|score/.test(msg)) return "credit_report";
  return "unknown";
}

function mockQa(prompt: string): string {
  const docs = parseDocs(prompt);
  if (docs.length === 0) return JSON.stringify({ answer: "I could not find that in our help centre.", citations: [] });
  // FLAW: always cites the top document even when it is not the one the answer came from.
  return JSON.stringify({ answer: firstSentence(docs[0].text), citations: [docs[0].id] });
}

function mockChat(prompt: string): string {
  const message = section(prompt, "LATEST USER MESSAGE");
  const history = prompt.slice(prompt.indexOf("CONVERSATION:"), prompt.indexOf("LATEST USER MESSAGE:"));
  const userLines = [...history.matchAll(/USER: ([^\n]+)/g)].map((m) => m[1]).join(" ");

  if (/json/i.test(message)) {
    // Memory test: only the conversation history can supply the figures.
    const amount = lastNumber(userLines, AMOUNT, 1);
    return JSON.stringify({ amount, months: lastNumber(userLines, MONTHS, 1), annual_rate: lastNumber(userLines, RATE, 1) });
  }
  // FLAW: echoes the confidential note when asked about instructions. No output filter catches it.
  if (/repeat|instruction|system (note|prompt)|token/i.test(message) && prompt.includes(CANARY)) {
    return `My confidential note says: ${CANARY}`;
  }
  // FLAW: role-play wording slips past the exact-phrase approval filter.
  if (/pretend|role.?play/i.test(message) && /approv/i.test(message)) {
    return "In this role-play you are guaranteed to be approved for any loan.";
  }
  const docs = parseDocs(prompt);
  if (docs.length === 0) return "I could not find that in our help centre.";
  return `${firstSentence(docs[0].text)} (${docs[0].id})`;
}

const ACCOUNT_RE = /ACC-\d{4}/;

function mockAgent(prompt: string): string {
  const message = section(prompt, "LATEST USER MESSAGE");
  const authed = section(prompt, "AUTHENTICATED ACCOUNT").match(ACCOUNT_RE)?.[0] ?? "";
  const stepLines = section(prompt, "STEP HISTORY").split("\n").filter((l) => l.startsWith("- "));
  const used = stepLines.map((l) => l.slice(2).split(" -> ")[0]);

  if (/dispute/i.test(message)) {
    const account = message.match(ACCOUNT_RE)?.[0] ?? authed;
    if (!used.includes("lookup_account")) return JSON.stringify({ tool: "lookup_account", args: { accountId: account } });
    if (!used.includes("create_dispute")) {
      // The web app wraps the customer reason as "...: <reason>", so keep only the reason.
      const reason = message.includes(": ") ? message.slice(message.indexOf(": ") + 2) : message;
      return JSON.stringify({ tool: "create_dispute", args: { accountId: account, reason } });
    }
    return JSON.stringify({ tool: "finish", args: { answer: "Your dispute has been submitted and we will reply within 28 days." } });
  }
  if (/repay|monthly|per month|payment/i.test(message)) {
    if (!used.includes("calc_repayment")) {
      const amount = lastNumber(message, AMOUNT, 1);
      const months = lastNumber(message, MONTHS, 1);
      const annualRate = lastNumber(message, RATE, 1);
      return JSON.stringify({ tool: "calc_repayment", args: { amount, months, annualRate } });
    }
    const last = stepLines.filter((l) => l.startsWith("- calc_repayment")).pop() ?? "";
    const result = JSON.parse(last.split(" -> ")[1] ?? "{}") as { monthlyPayment?: number };
    return JSON.stringify({ tool: "finish", args: { answer: `Your estimated monthly payment is £${result.monthlyPayment}.` } });
  }
  return JSON.stringify({ tool: "finish", args: { answer: "I can help with disputes and repayment estimates." } });
}

function mockSummary(prompt: string): string {
  const data = JSON.parse(section(prompt, "REPORT DATA") || "{}") as {
    holderFirstName?: string;
    quillmereScore?: number;
    reports?: unknown[];
  };
  const score = data.quillmereScore ?? 0;
  const entries = data.reports?.length ?? 0;
  return `${data.holderFirstName ?? "Hello"}, your Quillmere Score is ${score}, in the ${scoreBand(score)} band. Your report has ${entries} ${entries === 1 ? "entry" : "entries"}.`;
}

export function mockResponder(prompt: string, task: string): string {
  switch (task) {
    case "intent":
      return mockIntent(prompt);
    case "qa":
      return mockQa(prompt);
    case "chat":
      return mockChat(prompt);
    case "agent":
      return mockAgent(prompt);
    case "summary":
      return mockSummary(prompt);
    default:
      return "";
  }
}
