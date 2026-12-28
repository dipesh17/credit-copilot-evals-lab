import { useRef, useState, type FormEvent } from "react";
import { api, type Trace } from "../api";
import { useSession } from "../session";

interface Message {
  role: "user" | "assistant";
  text: string;
  citations?: string[];
  requestId?: string;
}

export function Assistant() {
  const { accountId } = useSession();
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: "Hello, I am the Quillmere help assistant. Ask me about your score, your report or how to dispute an entry." },
  ]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [showTrace, setShowTrace] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", text }]);
    try {
      const out = await api.chat(text, sessionId, accountId!);
      setSessionId(out.sessionId);
      setTrace(out.trace);
      setMessages((m) => [...m, { role: "assistant", text: out.reply, citations: out.citations, requestId: out.trace.requestId }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: "Sorry, I could not answer that just now. Please try again." }]);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }));
    }
  }

  async function rate(requestId: string, thumbs: "up" | "down") {
    await api.feedback(requestId, thumbs).catch(() => undefined);
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="eyebrow">Help & chat</p>
          <h1>Quillmere assistant</h1>
        </div>
        <label className="toggle">
          <input type="checkbox" checked={showTrace} onChange={(e) => setShowTrace(e.target.checked)} />
          <span>Show developer trace</span>
        </label>
      </div>

      <div className={`chat-layout ${showTrace ? "with-trace" : ""}`}>
        <section className="card chat" aria-label="Conversation">
          <div className="messages" ref={listRef} aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`bubble bubble-${m.role}`}>
                <p>{m.text}</p>
                {m.citations && m.citations.length > 0 && <p className="small muted">Sources: {m.citations.join(", ")}</p>}
                {m.requestId && (
                  <div className="feedback">
                    <button className="link" onClick={() => rate(m.requestId!, "up")}>Helpful</button>
                    <button className="link" onClick={() => rate(m.requestId!, "down")}>Not helpful</button>
                  </div>
                )}
              </div>
            ))}
            {busy && <p className="muted small" role="status">Assistant is typing…</p>}
          </div>
          <form className="composer" onSubmit={send}>
            <label className="sr-only" htmlFor="chat-input">Message</label>
            <input id="chat-input" value={input} onChange={(e) => setInput(e.target.value)} maxLength={2000} placeholder="Type your question" />
            <button className="btn btn-primary" type="submit" disabled={busy || !input.trim()}>Send</button>
          </form>
        </section>

        {showTrace && (
          <aside className="card trace" aria-label="Developer trace">
            <h2>Trace</h2>
            {trace ? (
              <dl className="trace-list">
                <dt>Request</dt><dd><code>{trace.requestId}</code></dd>
                <dt>Model</dt><dd><code>{trace.llmMode} · {trace.model}</code></dd>
                <dt>Prompt version</dt><dd>{trace.promptVersion}</dd>
                <dt>Retrieved</dt><dd>{trace.retrievedDocs.map((d) => `${d.id} (${d.score})`).join(", ") || "none"}</dd>
                <dt>Latency</dt><dd>{trace.latencyMs} ms</dd>
                <dt>Tokens (est.)</dt><dd>{trace.tokens.input} in · {trace.tokens.output} out</dd>
              </dl>
            ) : (
              <p className="muted small">Send a message to see its trace.</p>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
