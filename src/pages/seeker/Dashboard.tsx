import { useEffect, useState } from "react";
import { api, STATUSES, type InterviewSession, type ResumeReview, type Suggestions } from "../../api";
import { useApp } from "../../state";
import { href, navigate } from "../../router";
import { Badge, Button, Card, ErrorBox, PageHeader, ScoreBar, ScorePill, SectionLabel, cx, useAction } from "../../components/ui";

const CACHE = "shadowme.suggestions";

export function Dashboard() {
  const { jobs, profile, openJob } = useApp();
  const [interviews, setInterviews] = useState<InterviewSession[]>([]);
  const [review, setReview] = useState<ResumeReview | null>(null);
  const [sugg, setSugg] = useState<Suggestions | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(CACHE) ?? "null");
    } catch {
      return null;
    }
  });
  const action = useAction();

  useEffect(() => {
    api.listInterviews().then(setInterviews).catch(() => {});
    api.getResumeReview().then(setReview).catch(() => {});
  }, []);

  const graded = interviews.filter((i) => i.report);
  const avgInterview = graded.length ? Math.round(graded.reduce((a, i) => a + i.report!.overallScore, 0) / graded.length) : null;
  const applied = jobs.filter((j) => j.status !== "saved").length;
  const counts = Object.fromEntries(STATUSES.map((s) => [s, jobs.filter((j) => j.status === s).length]));

  async function getSuggestions() {
    const s = await action.run(api.suggestions);
    if (s) {
      setSugg(s);
      try {
        localStorage.setItem(CACHE, JSON.stringify(s));
      } catch {}
    }
  }

  const first = profile?.name?.split(" ")[0];
  const steps = [
    { done: !!profile?.resume.trim(), label: "Add your resume", to: "/app/resume" },
    { done: !!review, label: "Get an AI resume review", to: "/app/resume" },
    { done: interviews.length > 0, label: "Do your first mock interview", to: "/app/interview" },
    { done: jobs.length > 0, label: "Track a job you want", to: "/app/pipeline" },
  ];
  const progress = steps.filter((s) => s.done).length;

  return (
    <>
      <PageHeader title={first ? `Welcome back, ${first}` : "Welcome to ShadowMe"} subtitle="Your search at a glance and what to do next." actions={<Button onClick={() => navigate("/app/interview")}>Start mock interview</Button>} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Resume score" value={review ? review.overallScore : "–"} hint={review ? `ATS ${review.atsScore}` : "Not reviewed yet"} />
        <Stat label="Mock interviews" value={interviews.length} hint={avgInterview != null ? `Avg score ${avgInterview}` : "None graded yet"} />
        <Stat label="Applications" value={applied} hint={`${jobs.length} tracked`} />
        <Stat label="Interviews / offers" value={`${counts.interview} / ${counts.offer}`} hint="From your tracker" />
      </div>

      {progress < steps.length && (
        <Card className="mt-6" title={`Get set up · ${progress}/${steps.length}`}>
          <div className="mb-4">
            <ScoreBar progress score={(progress / steps.length) * 100} />
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {steps.map((s) => (
              <li key={s.label}>
                <a href={href(s.to)} className={cx("flex items-center gap-3 rounded-lg px-3 py-2 text-sm ring-1 transition", s.done ? "text-zinc-400 ring-zinc-100 line-through dark:ring-zinc-800" : "font-medium ring-zinc-200 hover:ring-brand-400 dark:ring-zinc-700")}>
                  <span className={cx("grid size-5 place-items-center rounded-full text-[10px] text-white", s.done ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-700")}>{s.done ? "✓" : ""}</span>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="AI suggestions"
          actions={
            <Button size="sm" onClick={getSuggestions} loading={action.busy}>
              {sugg ? "Refresh" : "Get suggestions"}
            </Button>
          }
        >
          <ErrorBox message={action.error} />
          {!sugg && !action.busy && <p className="text-sm text-zinc-500">The AI reviews your resume, applications and mock-interview results, then tells you what to do this week.</p>}
          {sugg && (
            <div className="space-y-6">
              <p className="text-sm text-zinc-700 dark:text-zinc-300">{sugg.summary}</p>
              <div>
                <SectionLabel>Next actions</SectionLabel>
                <ul className="space-y-2">
                  {sugg.nextActions.map((a, i) => (
                    <li key={i} className="flex gap-3 rounded-xl p-3 ring-1 ring-zinc-200 dark:ring-zinc-800">
                      <Badge color={a.priority === "high" ? "red" : a.priority === "medium" ? "amber" : "zinc"}>{a.priority}</Badge>
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold">{a.title}</p>
                        <p className="text-zinc-600 dark:text-zinc-400">{a.detail}</p>
                        {a.jobId && jobs.some((j) => j.id === a.jobId) && (
                          <button className="mt-1 text-xs font-semibold text-brand-600" onClick={() => openJob(a.jobId)}>
                            Open job →
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <SectionLabel>Roles to consider</SectionLabel>
                  <ul className="space-y-2 text-sm">
                    {sugg.roleIdeas.map((r, i) => (
                      <li key={i}>
                        <span className="font-semibold">{r.title}</span> <span className="text-zinc-600 dark:text-zinc-400">{r.why}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <SectionLabel>Skills to build</SectionLabel>
                  <ul className="space-y-2 text-sm">
                    {sugg.skillsToBuild.map((s, i) => (
                      <li key={i}>
                        <span className="font-semibold">{s.skill}</span> <span className="text-zinc-600 dark:text-zinc-400">{s.why}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Recent mock interviews" actions={<a className="text-sm font-semibold text-brand-600" href={href("/app/interview")}>All</a>}>
            {interviews.length === 0 ? (
              <p className="text-sm text-zinc-500">No interviews yet.</p>
            ) : (
              <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {interviews.slice(0, 4).map((i) => (
                  <li key={i.id}>
                    <a href={href(`/app/interview/${i.id}`)} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand-600">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{i.setup.role}</span>
                        <span className="text-xs text-zinc-500 capitalize">
                          {i.setup.type} · {new Date(i.createdAt).toLocaleDateString()}
                        </span>
                      </span>
                      {i.report ? <ScorePill score={i.report.overallScore} /> : <Badge>in progress</Badge>}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Applications" actions={<a className="text-sm font-semibold text-brand-600" href={href("/app/pipeline")}>Open</a>}>
            <ul className="space-y-2.5 text-sm">
              {STATUSES.map((s) => (
                <li key={s} className="grid grid-cols-[80px_1fr_24px] items-center gap-3">
                  <span className="capitalize text-zinc-600 dark:text-zinc-400">{s}</span>
                  <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div className="h-2 rounded-full bg-brand-500" style={{ width: `${jobs.length ? (counts[s] / jobs.length) * 100 : 0}%` }} />
                  </div>
                  <span className="text-right font-semibold tabular-nums">{counts[s]}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
      <p className="text-sm text-zinc-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{hint}</p>
    </div>
  );
}
