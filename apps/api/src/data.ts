// Loads the synthetic fixtures shared by the app and the evals.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface KbDoc { id: string; title: string; text: string }
export interface Account {
  accountId: string;
  ownerUserId: string;
  holderFirstName: string;
  quillmereScore: number;
  cards: Array<{ limit: number; balance: number }>;
  loans: Array<{ principal: number; annualRate: number; termMonths: number }>;
  reports: Array<{ entry: string; recordedOn: string; disputed: boolean }>;
}
export interface Offer {
  productId: string;
  name: string;
  type: "card" | "loan";
  annualRate: number;
  annualFee: number;
  minScore: number;
  minIncome: number;
  maxAmount: number;
}

const DATA_DIR = process.env.DATA_DIR ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../data");

function load<T>(file: string): T {
  return JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf8")) as T;
}

export const knowledgeBase = load<KbDoc[]>("knowledge_base.json");
export const accounts = load<Account[]>("accounts.json");
export const offers = load<Offer[]>("offers.json");
