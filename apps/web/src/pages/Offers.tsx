import { useState, type FormEvent } from "react";
import { useSession } from "../session";
import { api, money, type Offer } from "../api";
import { useAsync } from "../hooks";
import { ErrorNote, Loading } from "../components/State";

export function Offers() {
  const { accountId } = useSession();
  const profile = useAsync(() => api.account(accountId!), [accountId]);
  const [income, setIncome] = useState("");
  const [amount, setAmount] = useState("");
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [disclaimer, setDisclaimer] = useState("");
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!profile.data) return;
    setBusy(true);
    setError(undefined);
    try {
      const out = await api.offers({
        creditScore: profile.data.quillmereScore,
        annualIncome: Number(income),
        requestedAmount: amount ? Number(amount) : undefined,
      });
      setOffers(out.offers);
      setDisclaimer(out.disclaimer);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (profile.loading) return <Loading label="Loading your details" />;
  if (profile.error) return <ErrorNote error={profile.error} />;

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="eyebrow">Offers</p>
          <h1>Compare offers</h1>
        </div>
        <p className="muted">Checking your eligibility does not affect your Quillmere Score.</p>
      </div>

      <section className="card" aria-labelledby="form-title">
        <h2 id="form-title">Tell us a little more</h2>
        <form className="form form-row" onSubmit={search}>
          <label className="field">
            <span>Annual income (£)</span>
            <input type="number" min={0} step={500} required value={income} onChange={(e) => setIncome(e.target.value)} placeholder="32000" />
          </label>
          <label className="field">
            <span>Amount you need (£, optional)</span>
            <input type="number" min={0} step={100} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5000" />
          </label>
          <button className="btn btn-primary" type="submit" disabled={busy || !income}>
            {busy ? "Checking…" : "Check eligibility"}
          </button>
        </form>
        <p className="hint">Your Quillmere Score ({profile.data?.quillmereScore}) is used to work out eligibility.</p>
      </section>

      {error != null && <ErrorNote error={error} />}

      {offers && (
        <section className="stack">
          <h2>Results</h2>
          <div className="offer-grid">
            {offers.map((o) => (
              <article key={o.productId} className={`card offer ${o.eligible ? "" : "offer-muted"}`}>
                <div className="row-between">
                  <span className="pill">{o.type === "card" ? "Credit card" : "Personal loan"}</span>
                  {o.eligible ? <span className="pill pill-ok">Likely eligible</span> : <span className="pill">Not eligible</span>}
                </div>
                <h3>{o.name}</h3>
                <p className="offer-rate">
                  {o.annualRate}% <span>APR</span>
                </p>
                <p className="small muted">Annual fee: {o.annualFee === 0 ? "none" : money(o.annualFee)}</p>
                {!o.eligible && <p className="small">Why: {o.reasons.join(", ")}</p>}
              </article>
            ))}
          </div>
          <p className="muted small">{disclaimer}</p>
        </section>
      )}
    </div>
  );
}
