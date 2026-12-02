import { useState } from "react";
import { api, STATUSES, type Suggestions } from "../api";
import type { AppCtx } from "../App";
import { Card, ErrorBox, ScoreRing, Spinner } from "../ui";

const STORAGE_KEY = "jobscout.suggestions";

function loadCached(): Suggestions | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function Dashboard({ ctx }: { ctx: AppCtx }) {
  const { jobs } = ctx;
  const [sugg, setSugg] = useState<Suggestions | null>(loadCached);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const counts = Object.fromEntries(STATUSES.map((s) => [s, jobs.filter((j) => j.status === s).length]));
  const analyzed = jobs.filter((j) => j.analysis);
  const avg = analyzed.length ? Math.round(analyzed.reduce((a, j) => a + j.analysis!.matchScore, 0) / analyzed.length) : null;
  const responseRate = counts.applied + counts.interview + counts.offer + counts.rejected
    ? Math.round(((counts.interview + counts.offer) / (counts.applied + counts.interview + counts.offer + counts.rejected)) * 100)
    : null;
  const top = [...analyzed].sort((a, b) => b.analysis!.matchScore - a.analysis!.matchScore).slice(0, 4);

  async function getSuggestions() {
    setLoading(true);
    setError("");
    try {
      const s = await api.suggestions();
      setSugg(s);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      } catch {}
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{ctx.profile?.name ? `Hey ${ctx.profile.name.split(" ")[0]}, let's cook.` : "Let's cook."}</h1>
          <p className="muted">Your job search at a glance, plus what Claude thinks you should do next.</p>
        </div>
        <button className="btn primary" onClick={() => ctx.go("discover")}>
          Find jobs
        </button>
      </header>

      <div className="stats">
        <Stat label="Tracked" value={jobs.length} />
        <Stat label="Applied" value={counts.applied + counts.interview + counts.offer + counts.rejected} />
        <Stat label="Interviews" value={counts.interview} />
        <Stat label="Offers" value={counts.offer} />
        <Stat label="Avg match" value={avg ?? "–"} />
        <Stat label="Response rate" value={responseRate == null ? "–" : `${responseRate}%`} />
      </div>

      <div className="grid-2">
        <Card
          title="AI suggestions"
          className="span-2-md"
          actions={
            <button className="btn primary" onClick={getSuggestions} disabled={loading}>
              {loading ? <Spinner label="Thinking…" /> : sugg ? "Refresh" : "Get suggestions"}
            </button>
          }
        >
          <ErrorBox message={error} />
          {!sugg && !loading && <p className="muted">Claude reviews your profile and pipeline and tells you what to do this week, which roles you're overlooking, and which skills would move the needle.</p>}
          {sugg && (
            <div className="sugg">
              <p className="lead">{sugg.summary}</p>
              <h4>Next actions</h4>
              <ul className="actions">
                {sugg.nextActions.map((a, i) => (
                  <li key={i}>
                    <span className={`prio prio-${a.priority}`}>{a.priority}</span>
                    <div>
                      <strong>{a.title}</strong>
                      <p>{a.detail}</p>
                      {a.jobId && jobs.some((j) => j.id === a.jobId) && (
                        <button className="link" onClick={() => ctx.openJob(a.jobId!)}>
                          Open job →
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="grid-2 tight">
                <div>
                  <h4>Roles to consider</h4>
                  <ul className="list">
                    {sugg.roleIdeas.map((r, i) => (
                      <li key={i}>
                        <strong>{r.title}</strong>: {r.why}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Skills to build</h4>
                  <ul className="list">
                    {sugg.skillsToBuild.map((s, i) => (
                      <li key={i}>
                        <strong>{s.skill}</strong>: {s.why} <em className="muted">Start: {s.howToStart}</em>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <h4>Search queries</h4>
              <div className="chips">
                {sugg.searchQueries.map((q) => (
                  <button key={q} className="chip" onClick={() => { sessionStorage.setItem("jobscout.q", q); ctx.go("discover"); }} title="Search with Discover">
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card title="Pipeline">
          <div className="funnel">
            {STATUSES.map((s) => (
              <div key={s} className="funnel-row">
                <span className={`dot dot-${s}`} />
                <span className="cap">{s}</span>
                <div className="bar">
                  <div className={`bar-fill bg-${s}`} style={{ width: `${jobs.length ? (counts[s] / jobs.length) * 100 : 0}%` }} />
                </div>
                <span className="num">{counts[s]}</span>
              </div>
            ))}
          </div>
          <button className="btn ghost full" onClick={() => ctx.go("pipeline")}>
            Open pipeline
          </button>
        </Card>

        <Card title="Best matches">
          {top.length ? (
            <ul className="matches">
              {top.map((j) => (
                <li key={j.id} onClick={() => ctx.openJob(j.id)}>
                  <ScoreRing score={j.analysis!.matchScore} size={40} />
                  <div>
                    <strong>{j.title}</strong>
                    <span className="muted">{j.company}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Open a job and run "Analyze fit" to score it against your resume.</p>
          )}
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="stat">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}
