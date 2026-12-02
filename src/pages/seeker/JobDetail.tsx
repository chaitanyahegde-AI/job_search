import { useState } from "react";
import { api, STATUSES, type Job, type JobStatus } from "../../api";
import { useApp } from "../../state";
import { navigate } from "../../router";
import { BulletList, Button, CopyButton, Drawer, ErrorBox, Field, Input, LinkButton, Markdown, ScoreRing, SectionLabel, Select, Sources, Spinner, Tabs, Textarea, useAction, useStream, Badge } from "../../components/ui";

type Tab = "details" | "analysis" | "research" | "letter";

export function JobDetail({ job, onClose }: { job: Job; onClose: () => void }) {
  const { upsertJob, refresh } = useApp();
  const [tab, setTab] = useState<Tab>(job.analysis ? "analysis" : "details");

  async function remove() {
    if (!confirm(`Delete "${job.title}" at ${job.company}?`)) return;
    await api.deleteJob(job.id);
    onClose();
    refresh();
  }

  async function practise() {
    const s = await api.createInterview({ role: job.title, company: job.company, type: "mixed", level: "junior", questions: 5, jobId: job.id });
    onClose();
    navigate(`/app/interview/${s.id}`);
  }

  return (
    <Drawer onClose={onClose}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">{job.title}</h2>
          <p className="text-sm text-zinc-500">{[job.company, job.location, job.salary].filter(Boolean).join(" · ")}</p>
        </div>
        <button onClick={onClose} className="grid size-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800" aria-label="Close">
          <span className="icon">close</span>
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Select value={job.status} onChange={async (e) => upsertJob(await api.updateJob(job.id, { status: e.target.value as JobStatus }))} className="w-auto">
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Button variant="secondary" icon="mic" onClick={practise}>
          Practise interview
        </Button>
        {job.url && (
          <LinkButton variant="secondary" icon="open_in_new" href={job.url} target="_blank" rel="noopener noreferrer">
            Posting
          </LinkButton>
        )}
        <Button variant="danger" onClick={remove}>
          Delete
        </Button>
      </div>
      <div className="mt-6">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            ["details", "Details"],
            ["analysis", "Fit analysis"],
            ["research", "Company research"],
            ["letter", "Cover letter"],
          ]}
        />
      </div>
      <div className="mt-6 pb-10">
        {tab === "details" && <Details job={job} />}
        {tab === "analysis" && <Analysis job={job} />}
        {tab === "research" && <CompanyResearch job={job} />}
        {tab === "letter" && <CoverLetter job={job} />}
      </div>
    </Drawer>
  );
}

function Details({ job }: { job: Job }) {
  const { upsertJob } = useApp();
  const [form, setForm] = useState(job);
  const [saved, setSaved] = useState(false);
  const keys = ["title", "company", "location", "salary", "url", "description", "notes"] as const;
  const dirty = keys.some((k) => form[k] !== job[k]);
  const set = (k: keyof Job) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    upsertJob(await api.updateJob(job.id, Object.fromEntries(keys.map((k) => [k, form[k]]))));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title"><Input value={form.title} onChange={set("title")} /></Field>
        <Field label="Company"><Input value={form.company} onChange={set("company")} /></Field>
        <Field label="Location"><Input value={form.location} onChange={set("location")} /></Field>
        <Field label="Salary"><Input value={form.salary} onChange={set("salary")} /></Field>
      </div>
      <Field label="URL"><Input value={form.url} onChange={set("url")} /></Field>
      <Field label="Job description"><Textarea rows={10} value={form.description} onChange={set("description")} /></Field>
      <Field label="Notes"><Textarea rows={3} value={form.notes} onChange={set("notes")} placeholder="Recruiter name, referral, dates…" /></Field>
      <div className="flex items-center justify-end gap-3">
        {saved && <span className="text-sm text-zinc-500">Saved</span>}
        <Button disabled={!dirty} onClick={save}>Save changes</Button>
      </div>
    </div>
  );
}

function Analysis({ job }: { job: Job }) {
  const { upsertJob } = useApp();
  const action = useAction();
  const a = job.analysis;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">{job.description ? "Compares the posting against your resume." : "Tip: paste the job description under Details for a much better analysis."}</p>
        <Button onClick={() => action.run(async () => upsertJob(await api.analyze(job.id)))} loading={action.busy}>
          {a ? "Re-analyze" : "Analyze fit"}
        </Button>
      </div>
      <ErrorBox message={action.error} />
      {a && (
        <>
          <div className="flex items-center gap-5 rounded-2xl bg-white p-5 ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800">
            <ScoreRing score={a.matchScore} size={76} />
            <p className="text-sm">{a.verdict}</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div><SectionLabel className="text-emerald-600">Strengths</SectionLabel><BulletList items={a.strengths} tone="good" /></div>
            <div><SectionLabel className="text-red-600">Gaps</SectionLabel><BulletList items={a.gaps} tone="low" /></div>
          </div>
          <div>
            <SectionLabel>Missing keywords</SectionLabel>
            <div className="flex flex-wrap gap-1.5">{a.missingKeywords.length ? a.missingKeywords.map((k) => <Badge key={k}>{k}</Badge>) : <span className="text-sm text-zinc-500">None</span>}</div>
          </div>
          <div>
            <SectionLabel>Tailored resume bullets</SectionLabel>
            <ul className="space-y-2">
              {a.resumeBullets.map((b, i) => (
                <li key={i} className="flex items-start justify-between gap-3 rounded-lg bg-white p-3 text-sm ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800">
                  {b}
                  <CopyButton text={b} />
                </li>
              ))}
            </ul>
          </div>
          <div><SectionLabel>Likely interview questions</SectionLabel><BulletList items={a.interviewQuestions} /></div>
          {a.redFlags.length > 0 && <div><SectionLabel className="text-amber-600">Red flags</SectionLabel><BulletList items={a.redFlags} tone="mid" /></div>}
          <div><SectionLabel>Next steps</SectionLabel><BulletList items={a.nextSteps} /></div>
        </>
      )}
    </div>
  );
}

function CompanyResearch({ job }: { job: Job }) {
  const { refresh } = useApp();
  const s = useStream();
  const [focus, setFocus] = useState("");
  const text = s.running || s.text ? s.text : job.research?.markdown ?? "";
  const sources = s.running || s.sources.length ? s.sources : job.research?.sources ?? [];
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input placeholder="Optional focus: culture, layoffs, tech stack…" value={focus} onChange={(e) => setFocus(e.target.value)} />
        <Button loading={s.running} onClick={() => s.run("/api/ai/research", { company: job.company, role: job.title, focus, jobId: job.id }, () => refresh())}>
          {text ? "Re-research" : "Research company"}
        </Button>
      </div>
      <ErrorBox message={s.error} />
      {s.status && <Spinner label={s.status} className="text-zinc-500" />}
      <Sources sources={sources} />
      {text ? <Markdown text={text} /> : !s.running && <p className="text-sm text-zinc-500">A briefing on {job.company}: what they do, culture, interview process and how to pitch yourself.</p>}
    </div>
  );
}

function CoverLetter({ job }: { job: Job }) {
  const { refresh } = useApp();
  const s = useStream();
  const [tone, setTone] = useState("confident and warm");
  const text = s.running || s.text ? s.text : job.coverLetter ?? "";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Select value={tone} onChange={(e) => setTone(e.target.value)} className="w-auto normal-case">
          {["confident and warm", "formal and concise", "enthusiastic startup", "direct and technical"].map((t) => <option key={t}>{t}</option>)}
        </Select>
        <Button loading={s.running} onClick={() => s.run(`/api/ai/cover-letter/${job.id}`, { tone }, () => refresh())}>{text ? "Rewrite" : "Write cover letter"}</Button>
        {text && !s.running && <CopyButton text={text} />}
      </div>
      <ErrorBox message={s.error} />
      {s.running && !text && <Spinner label={s.status || "Writing…"} className="text-zinc-500" />}
      {text && <div className="rounded-2xl bg-white p-6 text-sm leading-7 whitespace-pre-wrap ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800">{text}</div>}
    </div>
  );
}
