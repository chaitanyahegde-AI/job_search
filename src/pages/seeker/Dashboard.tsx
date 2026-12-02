import { useEffect, useState } from "react";
import { api, STATUSES, type InterviewSession, type JobStatus, type PracticeProblem, type ResumeReview, type Suggestions } from "../../api";
import { useApp, userKey } from "../../state";
import { href, navigate } from "../../router";
import { Badge, Button, Card, ErrorBox, Icon, PageHeader, ScorePill, ScoreRing, cx, useAction } from "../../components/ui";

const CACHE = () => userKey("shadowme.suggestions");
const STAGE_BAR: Record<JobStatus, string> = {
  saved: "bg-zinc-500",
  applied: "bg-brand-500",
  interview: "bg-amber-500",
  offer: "bg-emerald-500",
  rejected: "bg-red-500",
};
const toneText = (s: number) => (s >= 75 ? "text-emerald-700 dark:text-emerald-300" : s >= 50 ? "text-amber-700 dark:text-amber-300" : "text-red-700 dark:text-red-300");

export function Dashboard() {
  const { jobs, profile, openJob, user } = useApp();
  const [interviews, setInterviews] = useState<InterviewSession[]>([]);
  const [review, setReview] = useState<ResumeReview | null>(null);
  const [practice, setPractice] = useState<PracticeProblem[]>([]);
  const [sugg, setSugg] = useState<Suggestions | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(CACHE()) ?? "null");
    } catch {
      return null;
    }
  });
  const action = useAction();

  useEffect(() => {
    api.listInterviews().then(setInterviews).catch(() => {});
    api.getResumeReview().then(setReview).catch(() => {});
    api.getPractice().then((p) => setPractice(p.problems)).catch(() => {});
  }, []);

  const graded = interviews.filter((i) => i.report);
  const avgInterview = graded.length ? Math.round(graded.reduce((a, i) => a + i.report!.overallScore, 0) / graded.length) : null;
  const counts = Object.fromEntries(STATUSES.map((s) => [s, jobs.filter((j) => j.status === s).length])) as Record<JobStatus, number>;
  const applied = jobs.length - counts.saved;

  async function getSuggestions() {
    const s = await action.run(api.suggestions);
    if (s) {
      setSugg(s);
      try {
        localStorage.setItem(CACHE(), JSON.stringify(s));
      } catch {}
    }
  }

  const first = (profile?.name || user?.name || "").split(" ")[0];
  const steps = [
    { done: !!profile?.resume.trim(), label: "Add your resume", to: "/app/resume" },
    { done: !!review, label: "Get an AI resume review", to: "/app/resume" },
    { done: interviews.length > 0, label: "Do your first mock interview", to: "/app/interview" },
    { done: jobs.length > 0, label: "Track a job you want", to: "/app/pipeline" },
  ];
  const progress = steps.filter((s) => s.done).length;
  const pct = Math.round((progress / steps.length) * 100);

  return (
    <>
      <PageHeader
        title={first ? `Welcome back, ${first}` : "Welcome to ShadowMe"}
        subtitle="Your job search and interview readiness at a glance."
        actions={
          <Button icon="mic" onClick={() => navigate("/app/interview")}>
            Start mock interview
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Resume score" value={review?.overallScore ?? "–"} hint={review ? `ATS ${review.atsScore}` : "Not reviewed yet"} hintClass={review ? toneText(review.atsScore) : undefined} ring={review?.overallScore} />
        <Stat label="Mock interviews" value={interviews.length} hint={avgInterview != null ? `Avg score ${avgInterview}` : "None graded yet"} hintClass={avgInterview != null ? toneText(avgInterview) : undefined} ring={avgInterview ?? undefined} />
        <Stat label="Applications" value={applied} hint={`${jobs.length} tracked`} />
        <Stat label="Interviews / offers" value={`${counts.interview} / ${counts.offer}`} hint={counts.interview ? `${counts.interview} active round${counts.interview > 1 ? "s" : ""}` : "From your tracker"} hintClass={counts.interview ? "text-emerald-700 dark:text-emerald-300" : undefined} />
      </div>

      {progress < steps.length && (
        <Card className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">
              Get set up · {progress}/{steps.length}
            </h2>
            <span className="text-sm text-brand-600 tabular-nums dark:text-brand-300">{pct}% complete</span>
          </div>
          <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className="h-full rounded-full bg-brand-500 transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <li key={s.label}>
                <a href={href(s.to)} className={cx("flex items-center gap-2 text-sm", s.done ? "text-zinc-400" : "font-medium hover:text-brand-600")}>
                  <Icon name={s.done ? "check_circle" : "radio_button_unchecked"} filled={s.done} className={s.done ? "text-emerald-500" : "text-zinc-400"} />
                  <span className={cx(s.done && "line-through")}>{s.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title={
            <span className="flex items-center gap-2">
              <Icon name="auto_awesome" className="text-brand-500" /> AI suggestions
            </span>
          }
          actions={
            <Button variant="secondary" size="sm" icon="refresh" onClick={getSuggestions} loading={action.busy}>
              {sugg ? "Refresh" : "Get suggestions"}
            </Button>
          }
        >
          <ErrorBox message={action.error} />
          {!sugg && !action.busy && <p className="text-sm text-zinc-500">The AI reviews your resume, applications and mock-interview results, then tells you what to do this week.</p>}
          {sugg && (
            <div className="space-y-6">
              <p className="text-sm leading-6 text-zinc-700 dark:text-zinc-300">{sugg.summary}</p>
              <div>
                <h3 className="mb-3 font-semibold">Next actions</h3>
                <ul className="space-y-3">
                  {sugg.nextActions.map((a, i) => {
                    const hasJob = a.jobId && jobs.some((j) => j.id === a.jobId);
                    return (
                      <li key={i} className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="flex flex-wrap items-center gap-2 font-semibold">
                            <Badge color={a.priority === "high" ? "red" : a.priority === "medium" ? "amber" : "zinc"}>{a.priority}</Badge>
                            {a.title}
                          </p>
                          <p className="mt-1 text-zinc-600 dark:text-zinc-400">{a.detail}</p>
                        </div>
                        {hasJob && (
                          <button className="shrink-0 text-sm font-medium text-brand-600 dark:text-brand-300" onClick={() => openJob(a.jobId)}>
                            Open job →
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="grid gap-6 border-t border-zinc-200 pt-5 sm:grid-cols-2 dark:border-zinc-800">
                <div>
                  <h3 className="mb-3 font-semibold">Roles to consider</h3>
                  <ul className="space-y-3 text-sm">
                    {sugg.roleIdeas.map((r, i) => (
                      <li key={i}>
                        <p className="font-medium">{r.title}</p>
                        <p className="text-zinc-600 dark:text-zinc-400">{r.why}</p>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="mb-3 font-semibold">Skills to build</h3>
                  <ul className="space-y-3 text-sm">
                    {sugg.skillsToBuild.map((s, i) => (
                      <li key={i}>
                        <p className="font-medium">{s.skill}</p>
                        <p className="text-zinc-600 dark:text-zinc-400">{s.why}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Recent mock interviews" actions={<a className="text-sm font-medium text-brand-600 dark:text-brand-300" href={href("/app/interview")}>All</a>}>
            {interviews.length === 0 ? (
              <p className="text-sm text-zinc-500">No interviews yet.</p>
            ) : (
              <ul className="-mx-2 space-y-1">
                {interviews.slice(0, 4).map((i) => (
                  <li key={i.id}>
                    <a href={href(`/app/interview/${i.id}`)} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {i.setup.role}
                          {i.setup.company && ` · ${i.setup.company}`}
                        </span>
                        <span className="text-sm text-zinc-500 capitalize">
                          {i.setup.type} · {new Date(i.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                        </span>
                      </span>
                      {i.report ? <ScorePill score={i.report.overallScore} /> : <Badge color="brand">in progress</Badge>}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Coding practice" actions={<a className="text-sm font-medium text-brand-600 dark:text-brand-300" href={href("/app/practice")}>Open</a>}>
            {practice.length === 0 ? (
              <div className="text-sm text-zinc-500">
                <p>Get LeetCode and HackerRank problems picked for your resume.</p>
                <Button size="sm" variant="secondary" icon="code" className="mt-3" onClick={() => navigate("/app/practice")}>
                  Start practising
                </Button>
              </div>
            ) : (
              <div>
                <div className="flex items-end gap-6">
                  <div>
                    <p className="text-2xl font-semibold tabular-nums">{practice.filter((p) => p.status === "solved").length}</p>
                    <p className="text-sm text-zinc-500">solved</p>
                  </div>
                  <div>
                    <p className="text-2xl font-semibold tabular-nums">{practice.filter((p) => p.status === "todo").length}</p>
                    <p className="text-sm text-zinc-500">to do</p>
                  </div>
                </div>
                {practice.find((p) => p.status === "todo") && (
                  <a href={practice.find((p) => p.status === "todo")!.url} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm hover:border-brand-300 dark:border-zinc-800">
                    <span className="truncate">Next: {practice.find((p) => p.status === "todo")!.title}</span>
                    <Icon name="open_in_new" className="text-base text-zinc-400" />
                  </a>
                )}
              </div>
            )}
          </Card>
          <Card title="Applications" actions={<a className="text-sm font-medium text-brand-600 dark:text-brand-300" href={href("/app/pipeline")}>Open</a>}>
            <ul className="space-y-3 text-sm">
              {STATUSES.map((s) => (
                <li key={s}>
                  <div className="mb-1 flex justify-between">
                    <span className="capitalize">{s}</span>
                    <span className="tabular-nums text-zinc-600 dark:text-zinc-400">{counts[s]}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div className={cx("h-full rounded-full", STAGE_BAR[s])} style={{ width: `${jobs.length ? (counts[s] / jobs.length) * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, hint, hintClass, ring }: { label: string; value: string | number; hint: string; hintClass?: string; ring?: number }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800">
      <div className="min-w-0">
        <p className="text-sm text-zinc-500">{label}</p>
        <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
        <p className={cx("mt-1 text-sm", hintClass ?? "text-zinc-500")}>{hint}</p>
      </div>
      {ring != null && (
        <div className="hidden sm:block">
          <ScoreRing score={ring} size={56} />
        </div>
      )}
    </div>
  );
}
