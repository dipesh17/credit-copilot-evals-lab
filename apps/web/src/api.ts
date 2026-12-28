// Thin client for the Quillmere API. Every response carries a trace, which the UI shows in the developer panel.
export interface Trace {
  requestId: string;
  endpoint: string;
  model: string;
  llmMode: string;
  promptVersion: string;
  retrievedDocs: Array<{ id: string; score: number }>;
  toolCalls: Array<{ tool: string; args: unknown; result: unknown; blocked: boolean }>;
  trajectory: string[];
  citations: string[];
  latencyMs: number;
  tokens: { input: number; output: number };
}

export interface AccountProfile {
  accountId: string;
  ownerUserId: string;
  holderFirstName: string;
  quillmereScore: number;
  band: "Poor" | "Fair" | "Good" | "Very good" | "Excellent";
  cardUtilisation: number;
  cards: Array<{ limit: number; balance: number }>;
  loans: Array<{ principal: number; annualRate: number; termMonths: number }>;
  reports: Array<{ entry: string; recordedOn: string; disputed: boolean }>;
}

export interface Dispute { disputeId: string; accountId: string; reason: string; status: string; createdAt: string }

export interface Offer { productId: string; name: string; type: "card" | "loan"; annualRate: number; annualFee: number; eligible: boolean; reasons: string[] }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as T;
}

const post = <T>(path: string, data: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(data) });

export const api = {
  accounts: () => request<{ accounts: Array<{ accountId: string; holderFirstName: string }> }>("/v1/accounts"),
  account: (id: string) => request<AccountProfile>(`/v1/accounts/${id}`),
  disputes: (id: string) => request<{ disputes: Dispute[] }>(`/v1/disputes/${id}`),
  dispute: (accountId: string, reason: string) =>
    post<{ answer: string; status: string; blocked: boolean; trace: Trace }>("/v1/agent/run", {
      message: `Please dispute this entry: ${reason}`,
      accountId,
    }),
  chat: (message: string, sessionId: string | undefined, accountId: string) =>
    post<{ sessionId: string; reply: string; citations: string[]; trace: Trace }>("/v1/chat", { message, sessionId, accountId }),
  documents: (accountId: string) => request<{ documents: Array<{ id: string; title: string; createdAt: string }> }>(`/v1/documents/${accountId}`),
  uploadDocument: (accountId: string, title: string, text: string) =>
    post<{ documentId: string; status: string }>("/v1/documents", { accountId, title, text }),
  offers: (input: { creditScore: number; annualIncome: number; requestedAmount?: number }) =>
    post<{ offers: Offer[]; disclaimer: string; trace: Trace }>("/v1/offers/recommend", { ...input, limit: 4 }),
  estimate: (input: { amount: number; months: number; annualRate: number }) =>
    post<{ monthlyPayment: number; totalPayable: number; disclaimer: string }>("/v1/repayments/estimate", input),
  trace: (requestId: string) => request<Trace>(`/v1/trace/${requestId}`),
  feedback: (requestId: string, thumbs: "up" | "down") => post<{ stored: boolean }>("/v1/feedback", { requestId, thumbs }),
};

export const money = (value: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 2 }).format(value);

export const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
