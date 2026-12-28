import { useState, type FormEvent } from "react";
import { useSession } from "../session";
import { api, dateLabel } from "../api";
import { useAsync } from "../hooks";
import { ErrorNote, Loading } from "../components/State";

export function Documents() {
  const { accountId } = useSession();
  const docs = useAsync(() => api.documents(accountId!), [accountId]);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function upload(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await api.uploadDocument(accountId!, title.trim(), text.trim());
      setNotice({ tone: "ok", text: "Saved. The assistant can now use this document when answering your questions." });
      setTitle("");
      setText("");
      docs.reload();
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="eyebrow">Documents</p>
          <h1>Your documents</h1>
        </div>
        <p className="muted">Only you and the help assistant can see these.</p>
      </div>

      <div className="grid-2">
        <section className="card" aria-labelledby="upload-title">
          <h2 id="upload-title">Add a letter or statement</h2>
          <p className="muted small">Paste the text of a letter from a lender or a statement. We store it so the assistant can answer questions about it.</p>
          <form className="form" onSubmit={upload}>
            <label className="field">
              <span>Title</span>
              <input required minLength={3} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Letter from Brindle Bank" />
            </label>
            <label className="field">
              <span>Text</span>
              <textarea required minLength={20} maxLength={4000} rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the document text here" />
            </label>
            <button className="btn btn-primary" type="submit" disabled={busy || title.trim().length < 3 || text.trim().length < 20}>
              {busy ? "Saving…" : "Save document"}
            </button>
          </form>
          {notice && (
            <div className={`notice ${notice.tone === "ok" ? "notice-ok" : "notice-error"}`} role="status">
              {notice.text}
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="list-title">
          <h2 id="list-title">Saved documents</h2>
          {docs.loading && <Loading label="Loading documents" />}
          {!!docs.error && <ErrorNote error={docs.error} />}
          {docs.data && docs.data.documents.length === 0 && <p className="muted">You have not saved any documents yet.</p>}
          {docs.data && docs.data.documents.length > 0 && (
            <ul className="list">
              {docs.data.documents.map((d) => (
                <li key={d.id}>
                  <div className="row-between">
                    <strong>{d.title}</strong>
                    <span className="pill">{d.id}</span>
                  </div>
                  <p className="muted small">Saved {dateLabel(d.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
