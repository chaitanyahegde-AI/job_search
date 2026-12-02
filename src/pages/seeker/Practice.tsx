import { useEffect, useMemo, useState } from "react";
import { api, type PracticeProblem, type PracticeState } from "../../api";
import { useApp } from "../../state";
import { href } from "../../router";
import { Button, Card, Elapsed, EmptyState, ErrorBox, Field, Icon, Input, PageHeader, Select, Spinner, cx, useAction } from "../../components/ui";

const DIFF_STYLE: Record<PracticeProblem["difficulty"], string> = {
  Easy: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  Medium: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  Hard: "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300",
};
const PLATFORM_STYLE: Record<PracticeProblem["platform"], string> = {
  LeetCode: "bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:ring-orange-900",
  HackerRank: "bg-green-50 text-green-700 ring-green-200 dark:bg-green-950/50 dark:text-green-300 dark:ring-green-900",
};
type Filter = "todo" | "solved" | "skipped" | "all";

export function Practice() {
  const { profile } = useApp();
  const [state, setState] = useState<PracticeState | null>(null);
  const [filter, setFilter] = useState<Filter>("todo");
  const [count, setCount] = useState(6);
  const [platform, setPlatform] = useState("both");
  const [level, setLevel] = useState("");
  const [focus, setFocus] = useState("");
  const [note, setNote] = useState("");
  const ai = useAction();

  useEffect(() => {
    api.getPractice().then(setState).catch(() => setState({ problems: [], plan: null }));
  }, []);

  const problems = state?.problems ?? [];
  const stats = useMemo(() => {
    const solved = problems.filter((p) => p.status === "solved");
    return {
      solved: solved.length,
      todo: problems.filter((p) => p.status === "todo").length,
      byDiff: (["Easy", "Medium", "Hard"] as const).map((d) => [d, solved.filter((p) => p.difficulty === d).length] as const),
    };
  }, [problems]);
  const shown = filter === "all" ? problems : problems.filter((p) => p.status === filter);

  async function suggest() {
    setNote("");
    const r = await ai.run(() => api.suggestPractice({ count, focus, platform, level }));
    if (r) {
      setState({ problems: r.problems, plan: r.plan });
      setFilter("todo");
      setNote(r.added ? `Added ${r.added} new problem${r.added > 1 ? "s" : ""}.` : "No new problems this time. Try a different focus.");
    }
  }

  async function setStatus(p: PracticeProblem, status: PracticeProblem["status"]) {
    const updated = await api.setPracticeStatus(p.id, status);
    setState((s) => s && { ...s, problems: s.problems.map((x) => (x.id === p.id ? updated : x)) });
  }
  async function remove(p: PracticeProblem) {
    await api.deletePractice(p.id);
    setState((s) => s && { ...s, problems: s.problems.filter((x) => x.id !== p.id) });
  }

  return (
    <>
      <PageHeader title="Coding practice" subtitle="LeetCode and HackerRank problems picked for your resume and target roles. Mark them solved and ask for new ones any time." />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Card title="Get new problems">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="How many">
                  <Select value={count} onChange={(e) => setCount(Number(e.target.value))} className="normal-case">
                    {[3, 6, 9, 12].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Platform">
                  <Select value={platform} onChange={(e) => setPlatform(e.target.value)} className="normal-case">
                    <option value="both">Both</option>
                    <option value="LeetCode">LeetCode</option>
                    <option value="HackerRank">HackerRank</option>
                  </Select>
                </Field>
              </div>
              <Field label="Your level">
                <Select value={level} onChange={(e) => setLevel(e.target.value)} className="normal-case">
                  <option value="">Infer from my resume</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="interview-ready">Interview-ready</option>
                </Select>
              </Field>
              <Field label="Focus" hint="(optional)">
                <Input value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. graphs, SQL joins, system design basics" />
              </Field>
              <ErrorBox message={ai.error} />
              <Button className="w-full" size="lg" icon="auto_awesome" onClick={suggest} loading={ai.busy}>
                {problems.length ? "Suggest new problems" : "Suggest problems"}
              </Button>
              <div className="text-center"><Elapsed running={ai.busy} /></div>
              {note && <p className="text-center text-sm text-zinc-500">{note}</p>}
              {!profile?.resume.trim() && (
                <p className="text-center text-sm text-zinc-500">
                  <a className="font-medium text-brand-600 dark:text-brand-300" href={href("/app/resume")}>Add your resume</a> for problems matched to your experience.
                </p>
              )}
            </div>
          </Card>

          <Card title="Progress">
            <div className="flex items-end gap-6">
              <div>
                <p className="text-3xl font-semibold tabular-nums">{stats.solved}</p>
                <p className="text-sm text-zinc-500">solved</p>
              </div>
              <div>
                <p className="text-3xl font-semibold tabular-nums">{stats.todo}</p>
                <p className="text-sm text-zinc-500">to do</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              {stats.byDiff.map(([d, n]) => (
                <span key={d} className={cx("rounded-full px-2.5 py-1 text-xs font-medium tabular-nums", DIFF_STYLE[d])}>
                  {d} · {n}
                </span>
              ))}
            </div>
          </Card>

          {state?.plan && state.plan.focusAreas.length > 0 && (
            <Card title={<span className="flex items-center gap-2"><Icon name="target" className="text-brand-500" /> Focus areas</span>}>
              <ul className="space-y-3 text-sm">
                {state.plan.focusAreas.map((f) => (
                  <li key={f.topic}>
                    <p className="font-medium">{f.topic}</p>
                    <p className="text-zinc-600 dark:text-zinc-400">{f.why}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap gap-1 rounded-full bg-zinc-100 p-1 text-sm font-medium dark:bg-zinc-800">
            {(
              [
                ["todo", "To do"],
                ["solved", "Solved"],
                ["skipped", "Skipped"],
                ["all", "All"],
              ] as const
            ).map(([f, label]) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cx("flex-1 rounded-full px-3 py-1.5 transition", filter === f ? "bg-white shadow-sm dark:bg-zinc-950" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200")}
              >
                {label}
                <span className="ml-1.5 text-xs text-zinc-400 tabular-nums">{f === "all" ? problems.length : problems.filter((p) => p.status === f).length}</span>
              </button>
            ))}
          </div>

          {state === null ? (
            <Spinner />
          ) : shown.length === 0 ? (
            <EmptyState
              icon={<Icon name="code" className="text-3xl" />}
              title={problems.length ? "Nothing here" : "No problems yet"}
              body={problems.length ? "Problems you mark will show up in this list." : "Click Suggest problems and your local AI will pick LeetCode and HackerRank problems that match your resume and target roles."}
            />
          ) : (
            <ul className="space-y-3">
              {shown.map((p) => (
                <li key={p.id} className={cx("rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200 transition dark:bg-ink dark:ring-zinc-800", p.status !== "todo" && "opacity-75")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cx("rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", PLATFORM_STYLE[p.platform])}>{p.platform}</span>
                        <span className={cx("rounded-full px-2 py-0.5 text-xs font-medium", DIFF_STYLE[p.difficulty])}>{p.difficulty}</span>
                        <span className="text-xs text-zinc-500">{p.topic}</span>
                      </div>
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className={cx("mt-2 inline-flex items-center gap-1 font-semibold hover:text-brand-600 dark:hover:text-brand-300", p.status === "solved" && "line-through decoration-zinc-400")}>
                        {p.title}
                        <Icon name="open_in_new" className="text-base text-zinc-400" />
                      </a>
                      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{p.why}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {p.status !== "solved" ? (
                        <Button size="sm" variant="secondary" icon="check" onClick={() => setStatus(p, "solved")}>
                          Solved
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" icon="undo" onClick={() => setStatus(p, "todo")}>
                          Undo
                        </Button>
                      )}
                      {p.status === "todo" && (
                        <Button size="sm" variant="ghost" onClick={() => setStatus(p, "skipped")}>
                          Skip
                        </Button>
                      )}
                      {p.status === "skipped" && (
                        <Button size="sm" variant="ghost" onClick={() => setStatus(p, "todo")}>
                          Restore
                        </Button>
                      )}
                      <button onClick={() => remove(p)} className="grid size-8 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-red-600 dark:hover:bg-zinc-800" aria-label={`Remove ${p.title}`}>
                        <Icon name="close" className="text-lg" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-zinc-500">Links open the platform's search for each title. Problem picks come from the AI, so if a title doesn't match exactly, the closest result is usually the one.</p>
        </div>
      </div>
    </>
  );
}
