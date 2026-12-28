import { Link } from "react-router-dom";
import { useSession } from "../session";
import { api, money, dateLabel } from "../api";
import { useAsync } from "../hooks";
import { ScoreGauge } from "../components/ScoreGauge";
import { ErrorNote, Loading } from "../components/State";

export function Home() {
  const { accountId } = useSession();
  const profile = useAsync(() => api.account(accountId!), [accountId]);

  if (profile.loading) return <Loading label="Loading your dashboard" />;
  if (profile.error) return <ErrorNote error={profile.error} />;
  const p = profile.data!;
  const balance = p.cards.reduce((s, c) => s + c.balance, 0);
  const limit = p.cards.reduce((s, c) => s + c.limit, 0);
  const utilisationPct = Math.round(p.cardUtilisation * 100);

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="eyebrow">Welcome back</p>
          <h1>Hi {p.holderFirstName}</h1>
        </div>
        <p className="muted">Your score updates weekly.</p>
      </div>

      <div className="grid-2">
        <section className="card score-card" aria-labelledby="score-title">
          <h2 id="score-title">Quillmere Score</h2>
          <ScoreGauge score={p.quillmereScore} band={p.band} />
          <p className="muted small">Scores run from 0 to 999. Your score is in the {p.band} band.</p>
          <Link to="/credit-report" className="btn btn-ghost">View credit report</Link>
        </section>

        <section className="card" aria-labelledby="util-title">
          <h2 id="util-title">Credit card use</h2>
          <p className="stat">
            {money(balance)} <span className="muted">of {money(limit)}</span>
          </p>
          <div className="meter" role="progressbar" aria-valuenow={utilisationPct} aria-valuemin={0} aria-valuemax={100} aria-label="Card utilisation">
            <span style={{ width: `${Math.min(utilisationPct, 100)}%` }} className={utilisationPct > 30 ? "meter-warn" : ""} />
          </div>
          <p className="muted small">
            You are using {utilisationPct}% of your limit. Keeping it under 30% can help your score.
          </p>
        </section>
      </div>

      <section className="card" aria-labelledby="actions-title">
        <h2 id="actions-title">What would you like to do?</h2>
        <div className="actions">
          <Link className="action" to="/offers">
            <strong>Compare offers</strong>
            <span className="muted small">See products you may be eligible for. Checking does not affect your score.</span>
          </Link>
          <Link className="action" to="/repayments">
            <strong>Estimate repayments</strong>
            <span className="muted small">Work out a monthly payment before you apply.</span>
          </Link>
          <Link className="action" to="/disputes">
            <strong>Dispute an entry</strong>
            <span className="muted small">Tell us if something on your report is wrong.</span>
          </Link>
          <Link className="action" to="/assistant">
            <strong>Ask our assistant</strong>
            <span className="muted small">Get answers about your score and your report.</span>
          </Link>
        </div>
      </section>

      {p.loans.length > 0 && (
        <section className="card" aria-labelledby="loans-title">
          <h2 id="loans-title">Your loans</h2>
          <table className="table">
            <thead>
              <tr><th>Amount borrowed</th><th>Interest rate</th><th>Term</th></tr>
            </thead>
            <tbody>
              {p.loans.map((l, i) => (
                <tr key={i}>
                  <td>{money(l.principal)}</td>
                  <td>{l.annualRate}% APR</td>
                  <td>{l.termMonths} months</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <p className="muted small">{p.reports[0] ? `Oldest entry on your report was recorded ${dateLabel(p.reports[0].recordedOn)}.` : "No entries on your report."}</p>
    </div>
  );
}
