import { useState, type FormEvent } from "react";
import type { AppCtx } from "../App";
import { Card, ErrorBox, Markdown, Sources, Spinner, useStream } from "../ui";

export function Research({ ctx }: { ctx: AppCtx }) {
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [focus, setFocus] = useState("");
  const s = useStream();

  const companies = [...new Set(ctx.jobs.map((j) => j.company))].slice(0, 8);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (company.trim()) s.run("/api/ai/research", { company, role, focus });
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Company research</h1>
          <p className="muted">A web-sourced briefing: news, culture, interview process, pay signals, and how to pitch yourself.</p>
        </div>
      </header>

      <form className="card form-grid" onSubmit={submit}>
        <label>
          Company<input className="input" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Razorpay" required />
        </label>
        <label>
          Role <span className="muted">(optional)</span>
          <input className="input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Backend Engineer" />
        </label>
        <label className="span-2">
          Focus <span className="muted">(optional)</span>
          <input className="input" value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. work-life balance, recent layoffs, tech stack" />
        </label>
        <div className="row between span-2 wrap">
          <div className="chips">
            {companies.map((c) => (
              <button type="button" key={c} className="chip" onClick={() => setCompany(c)}>
                {c}
              </button>
            ))}
          </div>
          <button className="btn primary" disabled={s.running}>
            {s.running ? <Spinner label="Researching…" /> : "Research"}
          </button>
        </div>
      </form>

      <ErrorBox message={s.error} />
      {(s.text || s.running) && (
        <Card title={company} actions={s.running && <button className="btn ghost" onClick={s.stop}>Stop</button>}>
          {s.status && <Spinner label={s.status} />}
          <Sources sources={s.sources} />
          <Markdown text={s.text} />
        </Card>
      )}
    </div>
  );
}
