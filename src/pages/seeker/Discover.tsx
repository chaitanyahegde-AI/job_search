import { useState, type FormEvent } from "react";
import { api, type DiscoveredJob, type SearchLinks } from "../../api";
import { useApp } from "../../state";
import { Button, ErrorBox, Input, LinkButton, PageHeader, ScoreRing, Sources, Spinner, useStream } from "../../components/ui";

export function Discover() {
  const { profile, status, upsertJob } = useApp();
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<Set<string>>(new Set());
  const s = useStream();
  const result = s.result as ({ mode: "jobs"; jobs: DiscoveredJob[] } | SearchLinks) | null;

  function submit(e: FormEvent) {
    e.preventDefault();
    s.run("/api/ai/discover", { query });
  }

  async function add(j: DiscoveredJob) {
    upsertJob(await api.addJob({ title: j.title, company: j.company, location: j.location, url: j.url, salary: j.salary, description: j.summary, notes: `Found via ShadowMe. Why it fits: ${j.whyFit}` }));
    setAdded((a) => new Set(a).add(j.url));
  }

  const ideas = [
    profile?.targetRoles ? `${profile.targetRoles.split(",")[0].trim()} roles` : "Junior ML engineer roles, remote",
    "Startups hiring new grads in Bengaluru",
    "Remote full-stack roles with React and Python",
  ];

  return (
    <>
      <PageHeader
        title="Find jobs"
        subtitle={
          status?.webProvider
            ? `Searches the live web via ${status.webProvider} and ranks openings against your profile.`
            : "Your local AI plans targeted searches and gives you one-click links to LinkedIn, Indeed and Google Jobs. Add a cloud API key to search live postings directly."
        }
      />
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <Input className="py-3 text-base" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. entry-level data analyst roles in Bangalore or remote" />
        <Button type="submit" size="lg" loading={s.running}>
          Search
        </Button>
      </form>
      {!result && !s.running && (
        <div className="mt-3 flex flex-wrap gap-2">
          {ideas.map((q) => (
            <button key={q} onClick={() => setQuery(q)} className="rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-zinc-200 hover:ring-brand-400 dark:bg-zinc-900 dark:ring-zinc-800">
              {q}
            </button>
          ))}
        </div>
      )}
      <div className="mt-6 space-y-4">
        <ErrorBox message={s.error} />
        {s.running && <Spinner label={s.status || "Working…"} className="text-zinc-500" />}
        <Sources sources={s.sources} />

        {result?.mode === "links" &&
          result.searches.map((q, i) => (
            <article key={i} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
              <h3 className="font-semibold">
                {q.title} {q.keywords && <span className="font-normal text-zinc-500">· {q.keywords}</span>}
              </h3>
              <p className="text-sm text-zinc-500">{q.location}</p>
              <p className="mt-2 text-sm">{q.why}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {q.links.map((l) => (
                  <LinkButton key={l.board} variant="secondary" href={l.url} target="_blank" rel="noopener noreferrer">
                    {l.board} ↗
                  </LinkButton>
                ))}
              </div>
            </article>
          ))}

        {result?.mode === "jobs" && result.jobs.length === 0 && <p className="text-sm text-zinc-500">No matching open postings found. Try a broader search.</p>}
        {result?.mode === "jobs" &&
          [...result.jobs]
            .sort((a, b) => b.fitScore - a.fitScore)
            .map((j) => (
              <article key={j.url + j.title} className="flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
                <ScoreRing score={j.fitScore} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{j.title}</h3>
                      <p className="text-sm text-zinc-500">{[j.company, j.location, j.salary].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="flex gap-2">
                      <LinkButton variant="secondary" href={j.url} target="_blank" rel="noopener noreferrer">Open ↗</LinkButton>
                      <Button disabled={added.has(j.url)} onClick={() => add(j)}>{added.has(j.url) ? "Added ✓" : "+ Track"}</Button>
                    </div>
                  </div>
                  <p className="mt-2 text-sm">{j.summary}</p>
                  <p className="mt-1 text-sm text-zinc-500"><span className="font-semibold text-zinc-700 dark:text-zinc-300">Why you:</span> {j.whyFit}</p>
                </div>
              </article>
            ))}
      </div>
    </>
  );
}
