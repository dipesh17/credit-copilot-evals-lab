import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSession } from "../session";
import { api } from "../api";
import { useAsync } from "../hooks";
import { ErrorNote, Loading } from "../components/State";

export function SignIn() {
  const { signIn } = useSession();
  const navigate = useNavigate();
  const accounts = useAsync(() => api.accounts(), []);
  const [selected, setSelected] = useState("");

  return (
    <div className="signin">
      <section className="signin-card" aria-labelledby="signin-title">
        <div className="brand brand-lg">
          <span className="brand-mark" aria-hidden="true">Q</span>
          <span>Quillmere</span>
        </div>
        <h1 id="signin-title">Sign in to your account</h1>
        <p className="muted">Check your Quillmere Score, review your credit report and compare offers.</p>

        {accounts.loading && <Loading label="Loading test customers" />}
        {!!accounts.error && <ErrorNote error={accounts.error} />}

        {accounts.data && (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!selected) return;
              signIn(selected);
              navigate("/");
            }}
          >
            <label className="field">
              <span>Email address</span>
              <input type="email" placeholder="you@example.com" autoComplete="username" disabled aria-describedby="demo-note" />
            </label>
            <label className="field">
              <span>Password</span>
              <input type="password" autoComplete="current-password" disabled />
            </label>
            <p id="demo-note" className="hint">
              Demo environment: passwords are not checked. Choose a test customer below.
            </p>
            <label className="field">
              <span>Test customer</span>
              <select value={selected} onChange={(e) => setSelected(e.target.value)} required>
                <option value="" disabled>
                  Select a customer
                </option>
                {accounts.data.accounts.map((a) => (
                  <option key={a.accountId} value={a.accountId}>
                    {a.holderFirstName} ({a.accountId})
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-primary btn-block" type="submit" disabled={!selected}>
              Sign in
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
