import { useEffect, useState } from "react";
import { api, STATUSES, type Job, type JobStatus } from "../api";
import type { AppCtx } from "../App";
import { ErrorBox, List, Markdown, ScoreRing, Sources, Spinner, useStream } from "../ui";

type Tab = "overview" | "analysis" | "research" | "letter";

export function JobDetail({ job, ctx, onClose }: { job: Job; ctx: AppCtx; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>(job.analysis ? "analysis" : "overview");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function remove() {
    if (!confirm(`Delete "${job.title}" at ${job.company}?`)) return;
    await api.deleteJob(job.id);
    onClose();
    ctx.refresh();
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <header className="drawer-head">
          <div>
            <h2>{job.title}</h2>
            <p className="muted">
              {job.company}
              {job.location && ` · ${job.location}`}
              {job.salary && ` · ${job.salary}`}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="row wrap">
          <select
            className="input status-select"
            value={job.status}
            onChange={async (e) => ctx.upsertJob(await api.updateJob(job.id, { status: e.target.value as JobStatus }))}
          >
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {job.url && (
            <a className="btn ghost" href={job.url} target="_blank" rel="noopener noreferrer">
              View posting ↗
            </a>
          )}
          <button className="btn ghost danger" onClick={remove}>
            Delete
          </button>
        </div>

        <nav className="tabs">
          {(
            [
              ["overview", "Details"],
              ["analysis", "Fit analysis"],
              ["research", "Company research"],
              ["letter", "Cover letter"],
            ] as [Tab, string][]
          ).map(([id, label]) => (
            <button key={id} className={`tab ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>

        <div className="drawer-body">
          {tab === "overview" && <Overview job={job} ctx={ctx} />}
          {tab === "analysis" && <Analysis job={job} ctx={ctx} />}
          {tab === "research" && <CompanyResearch job={job} ctx={ctx} />}
          {tab === "letter" && <CoverLetter job={job} ctx={ctx} />}
        </div>
      </aside>
    </div>
  );
}

function Overview({ job, ctx }: { job: Job; ctx: AppCtx }) {
  const [form, setForm] = useState(job);
  const [saved, setSaved] = useState(false);
  const dirty = (["title", "company", "location", "salary", "url", "description", "notes"] as const).some((k) => form[k] !== job[k]);
  const set = (k: keyof Job) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    const { title, company, location, salary, url, description, notes } = form;
    ctx.upsertJob(await api.updateJob(job.id, { title, company, location, salary, url, description, notes }));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="form-grid">
      <label>
        Title<input className="input" value={form.title} onChange={set("title")} />
      </label>
      <label>
        Company<input className="input" value={form.company} onChange={set("company")} />
      </label>
      <label>
        Location<input className="input" value={form.location} onChange={set("location")} />
      </label>
      <label>
        Salary<input className="input" value={form.salary} onChange={set("salary")} />
      </label>
      <label className="span-2">
        URL<input className="input" value={form.url} onChange={set("url")} />
      </label>
      <label className="span-2">
        Job description<textarea className="input" rows={10} value={form.description} onChange={set("description")} />
      </label>
      <label className="span-2">
        Notes<textarea className="input" rows={4} value={form.notes} onChange={set("notes")} placeholder="Recruiter name, referral, dates…" />
      </label>
      <div className="row end span-2">
        {saved && <span className="muted">Saved</span>}
        <button className="btn primary" disabled={!dirty} onClick={save}>
          Save changes
        </button>
      </div>
    </div>
  );
}

function Analysis({ job, ctx }: { job: Job; ctx: AppCtx }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const a = job.analysis;

  async function run() {
    setLoading(true);
    setError("");
    try {
      ctx.upsertJob(await api.analyze(job.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="stack">
      <div className="row between">
        <p className="muted">
          {job.description ? "Claude compares the posting against your resume." : "Tip: paste the job description in Details for a much better analysis."}
        </p>
        <button className="btn primary" onClick={run} disabled={loading}>
          {loading ? <Spinner label="Analyzing…" /> : a ? "Re-analyze" : "Analyze fit"}
        </button>
      </div>
      <ErrorBox message={error} />
      {a && (
        <>
          <div className="verdict">
            <ScoreRing score={a.matchScore} size={72} />
            <p>{a.verdict}</p>
          </div>
          <div className="grid-2 tight">
            <section>
              <h4 className="good-text">Strengths</h4>
              <List items={a.strengths} />
            </section>
            <section>
              <h4 className="low-text">Gaps</h4>
              <List items={a.gaps} />
            </section>
          </div>
          <section>
            <h4>Missing keywords</h4>
            {a.missingKeywords.length ? (
              <div className="chips">
                {a.missingKeywords.map((k) => (
                  <span key={k} className="chip static">
                    {k}
                  </span>
                ))}
              </div>
            ) : (
              <p className="muted">None. Your resume covers the key terms.</p>
            )}
          </section>
          <section>
            <h4>Tailored resume bullets</h4>
            <ul className="list copyable">
              {a.resumeBullets.map((b, i) => (
                <li key={i}>
                  {b}
                  <CopyBtn text={b} />
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h4>Likely interview questions</h4>
            <List items={a.interviewQuestions} />
          </section>
          {a.redFlags.length > 0 && (
            <section>
              <h4 className="mid-text">Red flags</h4>
              <List items={a.redFlags} />
            </section>
          )}
          <section>
            <h4>Next steps</h4>
            <List items={a.nextSteps} />
          </section>
          <p className="muted small">Analyzed {new Date(a.analyzedAt).toLocaleString()}</p>
        </>
      )}
    </div>
  );
}

function CompanyResearch({ job, ctx }: { job: Job; ctx: AppCtx }) {
  const s = useStream();
  const [focus, setFocus] = useState("");
  const text = s.running || s.text ? s.text : job.research?.markdown ?? "";
  const sources = s.running || s.sources.length ? s.sources : job.research?.sources ?? [];

  return (
    <div className="stack">
      <div className="row">
        <input className="input grow" placeholder="Optional focus, e.g. engineering culture, layoffs, visa sponsorship" value={focus} onChange={(e) => setFocus(e.target.value)} />
        <button
          className="btn primary"
          disabled={s.running}
          onClick={() => s.run("/api/ai/research", { company: job.company, role: job.title, focus, jobId: job.id }, () => ctx.refresh())}
        >
          {s.running ? <Spinner label="Researching…" /> : text ? "Re-research" : "Research company"}
        </button>
      </div>
      <ErrorBox message={s.error} />
      {s.status && <Spinner label={s.status} />}
      <Sources sources={sources} />
      {text ? <Markdown text={text} /> : !s.running && <p className="muted">Claude searches the web for news, culture, interview process and pay at {job.company}, then tells you how to pitch yourself.</p>}
      {job.research && !s.running && !s.text && <p className="muted small">Researched {new Date(job.research.at).toLocaleString()}</p>}
    </div>
  );
}

function CoverLetter({ job, ctx }: { job: Job; ctx: AppCtx }) {
  const s = useStream();
  const [tone, setTone] = useState("confident and warm");
  const text = s.running || s.text ? s.text : job.coverLetter ?? "";

  return (
    <div className="stack">
      <div className="row">
        <select className="input" value={tone} onChange={(e) => setTone(e.target.value)}>
          <option>confident and warm</option>
          <option>formal and concise</option>
          <option>enthusiastic startup</option>
          <option>direct and technical</option>
        </select>
        <button className="btn primary" disabled={s.running} onClick={() => s.run(`/api/ai/cover-letter/${job.id}`, { tone }, () => ctx.refresh())}>
          {s.running ? <Spinner label="Writing…" /> : text ? "Rewrite" : "Write cover letter"}
        </button>
        {text && !s.running && <CopyBtn text={text} label="Copy" />}
      </div>
      {!job.research && <p className="muted small">Tip: run Company research first and the letter will reference it.</p>}
      <ErrorBox message={s.error} />
      {s.status && !text && <Spinner label={s.status} />}
      {text && <div className="letter">{text}</div>}
    </div>
  );
}

function CopyBtn({ text, label = "⧉" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="copy-btn"
      title="Copy"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
    >
      {done ? "✓" : label}
    </button>
  );
}
