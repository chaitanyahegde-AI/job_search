import { useState, type FormEvent } from "react";
import { api, type DiscoveredJob } from "../api";
import type { AppCtx } from "../App";
import { ErrorBox, ScoreRing, Sources, Spinner, useStream } from "../ui";

export function Discover({ ctx }: { ctx: AppCtx }) {
  const [query, setQuery] = useState(() => {
    const q = sessionStorage.getItem("jobscout.q");
    sessionStorage.removeItem("jobscout.q");
    return q ?? "";
  });
  const [added, setAdded] = useState<Set<string>>(new Set());
  const s = useStream();
  const results = (s.result as { jobs: DiscoveredJob[] } | null)?.jobs ?? null;

  function submit(e: FormEvent) {
    e.preventDefault();
    s.run("/api/ai/discover", { query });
  }

  async function add(j: DiscoveredJob) {
    const job = await api.addJob({
      title: j.title,
      company: j.company,
      location: j.location,
      url: j.url,
      salary: j.salary,
      description: j.summary,
      notes: `Found via Discover. Why it fits: ${j.whyFit}`,
    });
    ctx.upsertJob(job);
    setAdded((a) => new Set(a).add(j.url));
  }

  const suggestions = [
    ctx.profile?.targetRoles ? `${ctx.profile.targetRoles.split(",")[0].trim()} roles posted this week` : "Junior ML engineer roles, remote",
    "AI startups hiring new grads in Bengaluru",
    "Remote full-stack roles using React and Python",
  ];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Discover jobs</h1>
          <p className="muted">Describe what you want. Claude searches the web for open postings and ranks them against your profile.</p>
        </div>
      </header>

      <form className="search" onSubmit={submit}>
        <input className="input big" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. entry-level data scientist roles in Bangalore or remote, fintech preferred" />
        <button className="btn primary big" disabled={s.running}>
          {s.running ? <Spinner label="Searching…" /> : "Search"}
        </button>
      </form>
      {!results && !s.running && (
        <div className="chips">
          {suggestions.map((q) => (
            <button key={q} className="chip" onClick={() => setQuery(q)}>
              {q}
            </button>
          ))}
        </div>
      )}

      <ErrorBox message={s.error} />
      {s.running && <div className="status-line"><Spinner label={s.status || "Working…"} /></div>}
      <Sources sources={s.sources} />

      {results && (
        <div className="results">
          {results.length === 0 && <p className="muted">No matching open postings found. Try a broader query.</p>}
          {[...results]
            .sort((a, b) => b.fitScore - a.fitScore)
            .map((j) => (
              <article key={j.url + j.title} className="result">
                <ScoreRing score={j.fitScore} size={52} />
                <div className="grow">
                  <div className="row between wrap">
                    <div>
                      <h3>{j.title}</h3>
                      <p className="muted">
                        {j.company} · {j.location}
                        {j.salary && ` · ${j.salary}`}
                      </p>
                    </div>
                    <div className="row">
                      <a className="btn ghost" href={j.url} target="_blank" rel="noopener noreferrer">
                        Open ↗
                      </a>
                      <button className="btn primary" disabled={added.has(j.url)} onClick={() => add(j)}>
                        {added.has(j.url) ? "Added ✓" : "+ Pipeline"}
                      </button>
                    </div>
                  </div>
                  <p>{j.summary}</p>
                  <p className="why">
                    <strong>Why you:</strong> {j.whyFit}
                  </p>
                </div>
              </article>
            ))}
        </div>
      )}
    </div>
  );
}
