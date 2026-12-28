import { useState, type FormEvent } from "react";
import { api, money } from "../api";
import { ErrorNote } from "../components/State";

export function Repayments() {
  const [amount, setAmount] = useState("5000");
  const [months, setMonths] = useState("36");
  const [rate, setRate] = useState("8.9");
  const [result, setResult] = useState<{ monthlyPayment: number; totalPayable: number; disclaimer: string } | null>(null);
  const [error, setError] = useState<unknown>();

  async function calculate(e: FormEvent) {
    e.preventDefault();
    setError(undefined);
    try {
      setResult(await api.estimate({ amount: Number(amount), months: Number(months), annualRate: Number(rate) }));
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="eyebrow">Repayments</p>
          <h1>Estimate a repayment</h1>
        </div>
      </div>
      <section className="card">
        <form className="form form-row" onSubmit={calculate}>
          <label className="field">
            <span>Amount (£)</span>
            <input type="number" min={100} step={100} required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label className="field">
            <span>Term (months)</span>
            <input type="number" min={6} max={120} required value={months} onChange={(e) => setMonths(e.target.value)} />
          </label>
          <label className="field">
            <span>Interest rate (% a year)</span>
            <input type="number" min={0} max={40} step={0.1} required value={rate} onChange={(e) => setRate(e.target.value)} />
          </label>
          <button className="btn btn-primary" type="submit">Calculate</button>
        </form>
        {error != null && <ErrorNote error={error} />}
        {result && (
          <div className="result">
            <div>
              <p className="muted small">Estimated monthly payment</p>
              <p className="stat">{money(result.monthlyPayment)}</p>
            </div>
            <div>
              <p className="muted small">Total to repay</p>
              <p className="stat">{money(result.totalPayable)}</p>
            </div>
            <p className="muted small result-note">{result.disclaimer}</p>
          </div>
        )}
      </section>
    </div>
  );
}
