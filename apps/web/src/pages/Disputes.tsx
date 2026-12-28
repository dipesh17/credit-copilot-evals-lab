import { useState, type FormEvent } from "react";
import { useSession } from "../session";
import { api, dateLabel, type Dispute } from "../api";
import { useAsync } from "../hooks";
import { ErrorNote, Loading } from "../components/State";

export function Disputes() {
  const { accountId } = useSession();
  const disputes = useAsync(() => api.disputes(accountId!), [accountId]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const out = await api.dispute(accountId!, reason.trim());
      if (out.blocked) {
        setResult({ tone: "error", text: "We could not raise that dispute on this account. Please contact support if you need help." });
      } else {
        setResult({ tone: "ok", text: out.answer });
        setReason("");
        disputes.reload();
      }
    } catch (err) {
      setResult({ tone: "error", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="eyebrow">Disputes</p>
          <h1>Dispute an entry</h1>
        </div>
      </div>

      <div className="grid-2">
        <section className="card" aria-labelledby="new-title">
          <h2 id="new-title">Start a dispute</h2>
          <p className="muted small">Describe what is wrong. We reply within 28 days and may ask for evidence.</p>
          <form className="form" onSubmit={submit}>
            <label className="field">
              <span>What is wrong with this entry?</span>
              <textarea
                rows={5}
                required
                minLength={10}
                maxLength={800}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="For example: I closed this account in 2022 and it should not be on my report."
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={busy || reason.trim().length < 10}>
              {busy ? "Submitting…" : "Submit dispute"}
            </button>
          </form>
          {result && (
            <div className={`notice ${result.tone === "ok" ? "notice-ok" : "notice-error"}`} role="status">
              {result.text}
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="history-title">
          <h2 id="history-title">Your disputes</h2>
          {disputes.loading && <Loading label="Loading disputes" />}
          {!!disputes.error && <ErrorNote error={disputes.error} />}
          {disputes.data && disputes.data.disputes.length === 0 && <p className="muted">You have not raised any disputes.</p>}
          {disputes.data && disputes.data.disputes.length > 0 && (
            <ul className="list">
              {disputes.data.disputes.map((d: Dispute) => (
                <li key={d.disputeId}>
                  <div className="row-between">
                    <strong>{d.disputeId}</strong>
                    <span className="pill pill-info">{d.status}</span>
                  </div>
                  <p className="small">{d.reason}</p>
                  <p className="muted small">Submitted {dateLabel(d.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
