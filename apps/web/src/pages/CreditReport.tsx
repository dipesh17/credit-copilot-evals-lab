import { Link } from "react-router-dom";
import { useSession } from "../session";
import { api, dateLabel, money } from "../api";
import { useAsync } from "../hooks";
import { ErrorNote, Loading } from "../components/State";

export function CreditReport() {
  const { accountId } = useSession();
  const profile = useAsync(() => api.account(accountId!), [accountId]);
  if (profile.loading) return <Loading label="Loading your report" />;
  if (profile.error) return <ErrorNote error={profile.error} />;
  const p = profile.data!;

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="eyebrow">Credit report</p>
          <h1>Your credit report</h1>
        </div>
        <p className="muted">Quillmere Score {p.quillmereScore} · {p.band}</p>
      </div>

      <section className="card" aria-labelledby="entries-title">
        <h2 id="entries-title">Entries</h2>
        {p.reports.length === 0 ? (
          <p className="muted">There are no entries on your report. That is good news.</p>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Entry</th><th>Recorded</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {p.reports.map((r, i) => (
                <tr key={i}>
                  <td>{r.entry}</td>
                  <td>{dateLabel(r.recordedOn)}</td>
                  <td>{r.disputed ? <span className="pill pill-info">Under dispute</span> : <span className="pill">Recorded</span>}</td>
                  <td className="right">
                    {!r.disputed && <Link to="/disputes" className="link">Dispute</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card" aria-labelledby="cards-title">
        <h2 id="cards-title">Credit cards</h2>
        <table className="table">
          <thead>
            <tr><th>Limit</th><th>Balance</th><th>Used</th></tr>
          </thead>
          <tbody>
            {p.cards.map((c, i) => (
              <tr key={i}>
                <td>{money(c.limit)}</td>
                <td>{money(c.balance)}</td>
                <td>{Math.round((c.balance / c.limit) * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="muted small">Entries stay on your report for up to six years. Paying on time helps your score recover.</p>
    </div>
  );
}
