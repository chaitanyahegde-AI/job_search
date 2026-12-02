import { useState, type FormEvent } from "react";
import { api, STATUSES, type Job, type JobStatus } from "../api";
import type { AppCtx } from "../App";
import { ErrorBox } from "../ui";

export function Pipeline({ ctx }: { ctx: AppCtx }) {
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);

  const q = filter.toLowerCase();
  const shown = ctx.jobs.filter((j) => !q || `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(q));

  async function move(id: string, status: JobStatus) {
    const job = ctx.jobs.find((j) => j.id === id);
    if (!job || job.status === status) return;
    ctx.upsertJob({ ...job, status });
    ctx.upsertJob(await api.updateJob(id, { status }));
  }

  return (
    <div className="page wide">
      <header className="page-head">
        <div>
          <h1>Pipeline</h1>
          <p className="muted">Drag cards between columns. Click a card for AI analysis, research and a cover letter.</p>
        </div>
        <div className="row">
          <input className="input" placeholder="Filter…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <button className="btn primary" onClick={() => setAdding(true)}>
            + Add job
          </button>
        </div>
      </header>

      {adding && <AddJob ctx={ctx} onClose={() => setAdding(false)} />}

      <div className="board">
        {STATUSES.map((s) => {
          const col = shown.filter((j) => j.status === s);
          return (
            <div
              key={s}
              className="column"
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragId) move(dragId, s);
                setDragId(null);
              }}
            >
              <div className="col-head">
                <span className={`dot dot-${s}`} />
                <span className="cap">{s}</span>
                <span className="muted">{col.length}</span>
              </div>
              {col.map((j) => (
                <JobCard key={j.id} job={j} onOpen={() => ctx.openJob(j.id)} onDrag={() => setDragId(j.id)} onMove={(st) => move(j.id, st)} />
              ))}
              {!col.length && <div className="col-empty">Drop here</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function JobCard({ job, onOpen, onDrag, onMove }: { job: Job; onOpen: () => void; onDrag: () => void; onMove: (s: JobStatus) => void }) {
  return (
    <article className="job-card" draggable onDragStart={onDrag} onClick={onOpen}>
      <div className="job-card-top">
        <strong>{job.title}</strong>
        {job.analysis && <span className={`score score-${job.analysis.matchScore >= 75 ? "good" : job.analysis.matchScore >= 50 ? "mid" : "low"}`}>{job.analysis.matchScore}</span>}
      </div>
      <span className="muted">{job.company}</span>
      {job.location && <span className="muted small">{job.location}</span>}
      <select
        className="mini-select"
        value={job.status}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onMove(e.target.value as JobStatus)}
        aria-label="Status"
      >
        {STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </article>
  );
}

export function AddJob({ ctx, onClose, initial }: { ctx: AppCtx; onClose: () => void; initial?: Partial<Job> }) {
  const [form, setForm] = useState<Partial<Job>>({ title: "", company: "", url: "", location: "", salary: "", description: "", ...initial });
  const [error, setError] = useState("");
  const set = (k: keyof Job) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.title?.trim() || !form.company?.trim()) return setError("Title and company are required.");
    try {
      const job = await api.addJob(form);
      ctx.upsertJob(job);
      onClose();
      ctx.openJob(job.id);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>Add a job</h2>
        <ErrorBox message={error} />
        <div className="form-grid">
          <label>
            Title<input className="input" value={form.title} onChange={set("title")} autoFocus />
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
            Posting URL<input className="input" value={form.url} onChange={set("url")} placeholder="https://…" />
          </label>
          <label className="span-2">
            Job description <span className="muted">(paste the full text for the best AI analysis)</span>
            <textarea className="input" rows={8} value={form.description} onChange={set("description")} />
          </label>
        </div>
        <div className="row end">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary">Add to pipeline</button>
        </div>
      </form>
    </div>
  );
}
