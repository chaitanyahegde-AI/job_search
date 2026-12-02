import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api, type InterviewSession, type InterviewSetup } from "../../api";
import { useApp } from "../../state";
import { href, navigate } from "../../router";
import { Badge, BulletList, Button, Card, Elapsed, EmptyState, ErrorBox, Field, Icon, Input, Markdown, PageHeader, ScoreBar, ScoreNumber, ScorePill, ScoreRing, SectionLabel, Select, Spinner, Textarea, ThemeToggle, cx, useAction, useStream } from "../../components/ui";

export function Interviews({ sessionId }: { sessionId?: string }) {
  return sessionId ? <Session key={sessionId} id={sessionId} /> : <Overview />;
}

// ---------- list + new interview ----------

function Overview() {
  const { profile, jobs } = useApp();
  const [list, setList] = useState<InterviewSession[] | null>(null);
  const [form, setForm] = useState<Partial<InterviewSetup>>({ role: "", company: "", type: "mixed", level: "junior", questions: 5 });
  const action = useAction();

  useEffect(() => {
    api.listInterviews().then(setList).catch(() => setList([]));
  }, []);
  useEffect(() => {
    if (profile?.targetRoles && !form.role) setForm((f) => ({ ...f, role: profile.targetRoles.split(",")[0].trim() }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const set = (k: keyof InterviewSetup) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: k === "questions" ? Number(e.target.value) : e.target.value }));

  async function start(e: FormEvent) {
    e.preventDefault();
    const s = await action.run(() => api.createInterview(form));
    if (s) navigate(`/app/interview/${s.id}`);
  }

  return (
    <>
      <PageHeader title="AI mock interviews" subtitle="Configure a tailored practice session or review your past interview reports." />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="New interview" className="lg:col-span-2">
          <form onSubmit={start} className="space-y-4">
            {jobs.length > 0 && (
              <Field label="Practise for a tracked job" hint="(optional)">
                <Select
                  value={form.jobId ?? ""}
                  className="normal-case"
                  onChange={(e) => {
                    const j = jobs.find((x) => x.id === e.target.value);
                    setForm((f) => ({ ...f, jobId: j?.id, ...(j && { role: j.title, company: j.company }) }));
                  }}
                >
                  <option value="">None</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} · {j.company}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Role">
                <Input required value={form.role} onChange={set("role")} placeholder="e.g. ML Engineer" />
              </Field>
              <Field label="Company">
                <Input value={form.company} onChange={set("company")} placeholder="e.g. Razorpay" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type">
                <Select value={form.type} onChange={set("type")}>
                  <option value="mixed">Mixed</option>
                  <option value="technical">Technical</option>
                  <option value="behavioral">Behavioural</option>
                  <option value="hr">HR screen</option>
                </Select>
              </Field>
              <Field label="Level">
                <Select value={form.level} onChange={set("level")}>
                  <option value="intern">Intern</option>
                  <option value="junior">Junior</option>
                  <option value="mid">Mid</option>
                  <option value="senior">Senior</option>
                </Select>
              </Field>
            </div>
            <label className="block space-y-2">
              <span className="flex justify-between text-sm font-medium">
                <span>Questions: {form.questions}</span>
                <span className="font-normal text-zinc-500">3–10</span>
              </span>
              <input type="range" min={3} max={10} value={form.questions} onChange={set("questions")} className="w-full accent-brand-500" />
            </label>
            <ErrorBox message={action.error} />
            <Button type="submit" size="lg" icon="play_arrow" className="w-full" loading={action.busy}>
              Start interview
            </Button>
            <p className="text-center text-sm text-zinc-500">
              {profile?.resume.trim() ? "Questions are tailored to your saved resume. " : "Add your resume so questions are tailored to you. "}
              <a className="font-medium text-brand-600 dark:text-brand-300" href={href("/app/resume")}>
                {profile?.resume.trim() ? "Update resume →" : "Add resume →"}
              </a>
            </p>
          </form>
        </Card>

        <div className="lg:col-span-3">
          <h2 className="mb-4 text-lg font-semibold">History</h2>
          {list === null ? (
            <Spinner />
          ) : list.length === 0 ? (
            <EmptyState icon={<Icon name="mic" className="text-3xl" />} title="No interviews yet" body="Your mock interviews and their scores will show up here." />
          ) : (
            <ul className="space-y-3">
              {list.map((s) => (
                <li key={s.id}>
                  <a href={href(`/app/interview/${s.id}`)} className="group flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200 transition hover:ring-brand-400 dark:bg-ink dark:ring-zinc-800">
                    {s.report ? <ScoreRing score={s.report.overallScore} size={52} /> : <div className="grid size-[52px] place-items-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-900/50 dark:text-brand-200"><Icon name="mic" /></div>}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        <span className="truncate">{s.setup.role}{s.setup.company && ` · ${s.setup.company}`}</span>
                        {!s.report && <Badge color="brand">in progress</Badge>}
                      </p>
                      <p className="mt-0.5 text-sm text-zinc-500">
                        {s.setup.type} · {s.setup.level} · {s.setup.questions} questions · {new Date(s.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                      </p>
                    </div>
                    <Icon name="chevron_right" className="text-zinc-400 transition group-hover:translate-x-0.5" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

// ---------- speech helpers (browser built-ins, free) ----------

type Recognition = { continuous: boolean; interimResults: boolean; lang: string; start(): void; stop(): void; onresult: ((e: any) => void) | null; onend: (() => void) | null; onerror: ((e: any) => void) | null };
const SpeechRec: (new () => Recognition) | undefined = typeof window !== "undefined" ? (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition : undefined;

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[*_#`>]/g, ""));
  u.rate = 1.02;
  speechSynthesis.speak(u);
}

function useDictation(onText: (t: string) => void) {
  const rec = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const toggle = useCallback(() => {
    if (!SpeechRec) return;
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = new SpeechRec();
    r.continuous = true;
    r.interimResults = false;
    r.lang = navigator.language || "en-US";
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim());
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    r.start();
    setListening(true);
  }, [listening, onText]);
  useEffect(() => () => rec.current?.stop(), []);
  return { supported: !!SpeechRec, listening, toggle, stop: () => rec.current?.stop() };
}

// ---------- live session ----------

function Session({ id }: { id: string }) {
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [answer, setAnswer] = useState("");
  const [finished, setFinished] = useState(false);
  const [voice, setVoice] = useState(() => localStorage.getItem("shadowme.voice") === "1");
  const s = useStream();
  const grade = useAction();
  const end = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const pending = useRef<string | null>(null);
  const dictation = useDictation(useCallback((t: string) => setAnswer((a) => (a ? `${a} ${t}` : t)), []));

  const reload = useCallback(async () => {
    const fresh = await api.getInterview(id);
    setSession(fresh);
    return fresh;
  }, [id]);

  const turn = useCallback(
    (ans?: string) =>
      s.run(`/api/ai/interview/${id}/turn`, { answer: ans ?? "" }, async (text, _src, result) => {
        pending.current = null;
        await reload();
        if ((result as { done?: boolean } | null)?.done) setFinished(true);
        if (voice && text) speak(text);
      }),
    [id, s, reload, voice],
  );

  useEffect(() => {
    reload().then((fresh) => {
      if (!fresh.report && fresh.transcript.length === 0 && !started.current) {
        started.current = true;
        turn();
      }
      if (!fresh.report && fresh.transcript.filter((t) => t.role === "interviewer").length > fresh.setup.questions) setFinished(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // If a turn fails, put the answer back in the box and resync with the server.
  useEffect(() => {
    if (s.error && pending.current) {
      setAnswer(pending.current);
      pending.current = null;
      reload();
    }
  }, [s.error, reload]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [session?.transcript.length, s.text]);

  useEffect(() => {
    try {
      localStorage.setItem("shadowme.voice", voice ? "1" : "0");
    } catch {}
    if (!voice && "speechSynthesis" in window) speechSynthesis.cancel();
  }, [voice]);

  if (!session) return <Spinner label="Loading interview…" />;
  if (session.report) return <Report session={session} />;

  const asked = Math.min(session.transcript.filter((t) => t.role === "interviewer").length, session.setup.questions);
  const answered = session.transcript.filter((t) => t.role === "candidate").length;
  const awaitingAnswer = session.transcript.at(-1)?.role === "interviewer" && !finished;

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!answer.trim() || s.running) return;
    dictation.stop();
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    const a = answer.trim();
    pending.current = a;
    setAnswer("");
    setSession((cur) => (cur ? { ...cur, transcript: [...cur.transcript, { role: "candidate", content: a }] } : cur));
    turn(a);
  }

  async function getFeedback() {
    const graded = await grade.run(() => api.evaluateInterview(id));
    if (graded) setSession(graded);
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-zinc-50 dark:bg-zinc-950">
      {/* focus-mode top bar */}
      <header className="relative border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-ink">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <a href={href("/app/interview")} className="flex shrink-0 items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
              <Icon name="arrow_back" className="text-lg" />
              <span className="hidden sm:inline">All interviews</span>
            </a>
            <span className="h-5 w-px bg-zinc-200 dark:bg-zinc-800" />
            <h1 className="truncate text-sm font-semibold">
              {session.setup.role}
              {session.setup.company && ` · ${session.setup.company}`}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
              <button
                type="button"
                role="switch"
                aria-checked={voice}
                onClick={() => setVoice(!voice)}
                className={cx("relative h-5 w-9 rounded-full transition", voice ? "bg-brand-500" : "bg-zinc-300 dark:bg-zinc-700")}
              >
                <span className={cx("absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition", voice && "translate-x-4")} />
              </button>
              <span className="hidden sm:inline">Read questions aloud</span>
            </label>
            <Badge color="brand">
              Question {Math.max(asked, 1)} / {session.setup.questions}
            </Badge>
            <ThemeToggle />
          </div>
        </div>
        <div className="absolute inset-x-0 -bottom-px h-0.5 bg-zinc-200 dark:bg-zinc-800">
          <div className="h-full bg-brand-500 transition-all duration-300" style={{ width: `${(answered / session.setup.questions) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-hidden px-4 py-5">
      <div className="flex-1 space-y-5 overflow-y-auto rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200 sm:p-6 dark:bg-ink dark:ring-zinc-800">
        {session.transcript.map((t, i) => (
          <Bubble key={i} role={t.role} text={t.content} onSpeak={t.role === "interviewer" ? () => speak(t.content) : undefined} />
        ))}
        {s.running && <Bubble role="interviewer" text={s.text} pending />}
        <ErrorBox message={s.error} />
        {s.error && session.transcript.length === 0 && (
          <Button variant="secondary" size="sm" onClick={() => turn()}>
            Retry
          </Button>
        )}
        <div ref={end} />
      </div>

      {finished || answered >= session.setup.questions ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl bg-brand-50 p-5 text-center ring-1 ring-brand-200 dark:bg-brand-900/30 dark:ring-brand-800">
          <p className="font-semibold">Interview complete</p>
          <ErrorBox message={grade.error} />
          <Button size="lg" icon="insights" onClick={getFeedback} loading={grade.busy}>
            {grade.busy ? "Grading your answers…" : "Get my feedback report"}
          </Button>
          <Elapsed running={grade.busy} />
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800">
          <Textarea
            rows={3}
            value={answer}
            disabled={!awaitingAnswer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
            }}
            placeholder={awaitingAnswer ? "Type your answer, or press the mic and speak…" : "Waiting for the interviewer…"}
            className="bg-zinc-50 dark:bg-zinc-950"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {dictation.supported ? (
                <Button type="button" icon={dictation.listening ? "stop_circle" : "mic"} variant={dictation.listening ? "danger" : "secondary"} onClick={dictation.toggle} disabled={!awaitingAnswer}>
                  {dictation.listening ? "Stop" : "Speak"}
                </Button>
              ) : (
                <span className="text-xs text-zinc-500">Voice answers need Chrome or Edge.</span>
              )}
              {dictation.listening && <span className="flex items-center gap-1.5 text-xs text-red-600"><span className="size-2 animate-pulse rounded-full bg-red-500" />Listening</span>}
            </div>
            <div className="flex items-center gap-2">
              {answered > 0 && (
                <Button type="button" variant="ghost" onClick={getFeedback} loading={grade.busy}>
                  End & get feedback
                </Button>
              )}
              <Button type="submit" disabled={!answer.trim() || s.running || !awaitingAnswer}>
                Send answer
                <Icon name="send" className="text-lg" />
              </Button>
            </div>
          </div>
          <ErrorBox message={grade.error} />
        </form>
      )}
      </div>
    </div>
  );
}

function Bubble({ role, text, pending, onSpeak }: { role: "interviewer" | "candidate"; text: string; pending?: boolean; onSpeak?: () => void }) {
  const isAI = role === "interviewer";
  return (
    <div className={cx("flex gap-3", !isAI && "flex-row-reverse")}>
      <div className={cx("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", isAI ? "bg-gradient-to-br from-brand-500 to-violet-brand text-white" : "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200")}>{isAI ? "AI" : "You"}</div>
      <div className={cx("max-w-[80%]", !isAI && "flex flex-col items-end")}>
        <div className={cx("rounded-2xl px-4 py-3 text-sm leading-6", isAI ? "bg-zinc-100 dark:bg-zinc-800" : "bg-brand-500 whitespace-pre-wrap text-white")}>
          {pending && !text ? (
            <span className="flex items-center gap-2 text-zinc-500">
              <Icon name="psychology" className="animate-pulse text-lg" />
              Interviewer is thinking…
            </span>
          ) : isAI ? (
            <Markdown text={text} />
          ) : (
            text
          )}
        </div>
        {onSpeak && (
          <button onClick={onSpeak} className="mt-1 ml-1 flex items-center gap-1 text-xs text-zinc-500 hover:text-brand-600" aria-label="Read aloud">
            <Icon name="volume_up" className="text-sm" /> Play
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- report ----------

export function verdictLabel(score: number) {
  if (score >= 85) return { text: "Excellent", color: "green" as const };
  if (score >= 75) return { text: "Strong performance", color: "green" as const };
  if (score >= 60) return { text: "Getting there", color: "amber" as const };
  if (score >= 50) return { text: "Needs practice", color: "amber" as const };
  return { text: "Keep practising", color: "red" as const };
}

function Report({ session }: { session: InterviewSession }) {
  const r = session.report!;
  const action = useAction();
  const label = verdictLabel(r.overallScore);
  async function retry() {
    const s = await action.run(() => api.createInterview(session.setup));
    if (s) navigate(`/app/interview/${s.id}`);
  }
  return (
    <div className="mx-auto max-w-5xl">
      <a href={href("/app/interview")} className="mb-2 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <Icon name="arrow_back" className="text-base" /> All interviews
      </a>
      <PageHeader
        title="Interview report"
        subtitle={
          <span>
            {[session.setup.role, session.setup.company, session.setup.type, new Date(session.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })].filter(Boolean).join(" · ")}
          </span>
        }
        actions={
          <Button icon="replay" onClick={retry} loading={action.busy}>
            Practise again
          </Button>
        }
      />
      <div className="space-y-6">
        <Card>
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <ScoreRing score={r.overallScore} size={112} />
            <div>
              <Badge color={label.color}>{label.text}</Badge>
              <p className="mt-2 text-base leading-7 text-zinc-800 dark:text-zinc-200">{r.verdict}</p>
            </div>
          </div>
        </Card>
        <Card title="Breakdown">
          <ul className="space-y-5">
            {r.dimensions.map((d) => (
              <li key={d.name}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="font-medium">{d.name}</span>
                  <ScoreNumber score={d.score} />
                </div>
                <ScoreBar score={d.score} />
                <p className="mt-1.5 text-sm text-zinc-500">{d.comment}</p>
              </li>
            ))}
          </ul>
        </Card>
        <div className="grid gap-6 sm:grid-cols-2">
          <Card title="What went well"><BulletList items={r.strengths} tone="good" /></Card>
          <Card title="Practise next"><BulletList items={r.improvements} tone="mid" /></Card>
        </div>
        <Card title="Question by question">
          <div className="space-y-3">
            {r.perQuestion.map((q, i) => (
              <details key={i} className="group rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
                  <ScorePill score={q.score} />
                  <span className="flex-1 text-sm font-semibold">{q.question}</span>
                  <Icon name="expand_more" className="text-zinc-400 transition group-open:rotate-180" />
                </summary>
                <div className="space-y-4 border-t border-zinc-200 px-4 pt-3 pb-4 text-sm dark:border-zinc-800">
                  <div>
                    <p className="mb-1 font-medium">Feedback</p>
                    <p className="text-zinc-600 dark:text-zinc-400">{q.feedback}</p>
                  </div>
                  <div>
                    <p className="mb-1.5 font-medium text-brand-600 dark:text-brand-300">A stronger answer</p>
                    <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-ink">
                      <Markdown text={q.strongerAnswer} />
                    </div>
                  </div>
                </div>
              </details>
            ))}
          </div>
        </Card>
        <details className="group rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800">
          <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-semibold sm:p-6">
            Full transcript
            <Icon name="expand_more" className="text-zinc-400 transition group-open:rotate-180" />
          </summary>
          <div className="space-y-4 px-5 pb-6 sm:px-6">
            {session.transcript.map((t, i) => (
              <Bubble key={i} role={t.role} text={t.content} />
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
