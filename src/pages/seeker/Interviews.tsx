import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { api, type InterviewSession, type InterviewSetup } from "../../api";
import { useApp } from "../../state";
import { href, navigate } from "../../router";
import { Badge, BulletList, Button, Card, EmptyState, ErrorBox, Field, Input, Markdown, PageHeader, ScoreBar, ScorePill, ScoreRing, SectionLabel, Select, Spinner, Textarea, cx, useAction, useStream } from "../../components/ui";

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
      <PageHeader title="AI mock interviews" subtitle="An AI interviewer asks tailored questions one at a time. Answer by typing or speaking, then get a scored report." />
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
            <Field label="Role">
              <Input required value={form.role} onChange={set("role")} placeholder="e.g. Backend Engineer" />
            </Field>
            <Field label="Company" hint="(optional)">
              <Input value={form.company} onChange={set("company")} placeholder="e.g. Razorpay" />
            </Field>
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
            <Field label={`Questions: ${form.questions}`}>
              <input type="range" min={3} max={10} value={form.questions} onChange={set("questions")} className="w-full accent-brand-600" />
            </Field>
            <ErrorBox message={action.error} />
            <Button type="submit" size="lg" className="w-full" loading={action.busy}>
              Start interview
            </Button>
            {!profile?.resume.trim() && (
              <p className="text-xs text-zinc-500">
                Tip: <a className="font-semibold text-brand-600" href={href("/app/resume")}>add your resume</a> so questions are tailored to your experience.
              </p>
            )}
          </form>
        </Card>

        <div className="lg:col-span-3">
          <SectionLabel>History</SectionLabel>
          {list === null ? (
            <Spinner />
          ) : list.length === 0 ? (
            <EmptyState icon="🎙" title="No interviews yet" body="Your mock interviews and their scores will show up here." />
          ) : (
            <ul className="space-y-3">
              {list.map((s) => (
                <li key={s.id}>
                  <a href={href(`/app/interview/${s.id}`)} className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200 transition hover:ring-brand-400 dark:bg-zinc-900 dark:ring-zinc-800">
                    {s.report ? <ScoreRing score={s.report.overallScore} size={48} /> : <div className="grid size-12 place-items-center rounded-full bg-zinc-100 text-lg dark:bg-zinc-800">🎙</div>}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {s.setup.role}
                        {s.setup.company && <span className="font-normal text-zinc-500"> · {s.setup.company}</span>}
                      </p>
                      <p className="text-xs text-zinc-500 capitalize">
                        {s.setup.type} · {s.setup.level} · {s.setup.questions} questions · {new Date(s.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    {!s.report && <Badge color="amber">in progress</Badge>}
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
    <div className="flex h-[calc(100dvh-7rem)] flex-col lg:h-[calc(100dvh-5rem)]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <a href={href("/app/interview")} className="text-sm text-zinc-500 hover:text-zinc-800">← All interviews</a>
          <h1 className="truncate text-xl font-bold">
            {session.setup.role}
            {session.setup.company && <span className="font-normal text-zinc-500"> · {session.setup.company}</span>}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} className="accent-brand-600" />
            Read questions aloud
          </label>
          <Badge color="brand">
            Question {Math.max(asked, 1)} / {session.setup.questions}
          </Badge>
        </div>
      </div>
      <div className="mb-4">
        <ScoreBar progress score={(answered / session.setup.questions) * 100} />
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto rounded-2xl bg-white p-4 ring-1 ring-zinc-200 sm:p-6 dark:bg-zinc-900 dark:ring-zinc-800">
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
          <Button size="lg" onClick={getFeedback} loading={grade.busy}>
            {grade.busy ? "Grading your answers…" : "Get my feedback report"}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 rounded-2xl bg-white p-3 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
          <Textarea
            rows={3}
            value={answer}
            disabled={!awaitingAnswer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
            }}
            placeholder={awaitingAnswer ? "Type your answer, or press the mic and speak…" : "Waiting for the interviewer…"}
            className="ring-0 shadow-none focus:ring-0"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {dictation.supported ? (
                <Button type="button" variant={dictation.listening ? "danger" : "secondary"} onClick={dictation.toggle} disabled={!awaitingAnswer}>
                  {dictation.listening ? "■ Stop" : "🎙 Speak"}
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
              </Button>
            </div>
          </div>
          <ErrorBox message={grade.error} />
        </form>
      )}
    </div>
  );
}

function Bubble({ role, text, pending, onSpeak }: { role: "interviewer" | "candidate"; text: string; pending?: boolean; onSpeak?: () => void }) {
  const isAI = role === "interviewer";
  return (
    <div className={cx("flex gap-3", !isAI && "flex-row-reverse")}>
      <div className={cx("grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold", isAI ? "bg-gradient-to-br from-brand-500 to-violet-600 text-white" : "bg-zinc-200 dark:bg-zinc-700")}>{isAI ? "AI" : "You"}</div>
      <div className={cx("max-w-[85%] rounded-2xl px-4 py-3 text-sm", isAI ? "rounded-tl-sm bg-zinc-100 dark:bg-zinc-800" : "rounded-tr-sm bg-brand-600 whitespace-pre-wrap text-white")}>
        {pending && !text ? <Spinner label="Interviewer is thinking…" className="text-zinc-500" /> : isAI ? <Markdown text={text} /> : text}
        {onSpeak && (
          <button onClick={onSpeak} className="mt-1 block text-xs text-zinc-500 hover:text-brand-600" aria-label="Read aloud">
            🔊 Play
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- report ----------

function Report({ session }: { session: InterviewSession }) {
  const r = session.report!;
  const action = useAction();
  async function retry() {
    const s = await action.run(() => api.createInterview(session.setup));
    if (s) navigate(`/app/interview/${s.id}`);
  }
  return (
    <>
      <PageHeader
        title="Interview report"
        subtitle={
          <>
            <a href={href("/app/interview")} className="text-brand-600">← All interviews</a> · {session.setup.role} · <span className="capitalize">{session.setup.type}</span> · {new Date(session.createdAt).toLocaleString()}
          </>
        }
        actions={
          <Button onClick={retry} loading={action.busy}>
            Practise again
          </Button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <div className="flex flex-col items-center text-center">
            <ScoreRing score={r.overallScore} size={120} />
            <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">{r.verdict}</p>
          </div>
        </Card>
        <Card title="Breakdown" className="lg:col-span-2">
          <ul className="space-y-4">
            {r.dimensions.map((d) => (
              <li key={d.name}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-semibold">{d.name}</span>
                  <span className="font-semibold tabular-nums">{d.score}</span>
                </div>
                <ScoreBar score={d.score} />
                <p className="mt-1 text-xs text-zinc-500">{d.comment}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <Card title="What went well"><BulletList items={r.strengths} tone="good" /></Card>
        <Card title="Practise next"><BulletList items={r.improvements} tone="mid" /></Card>
      </div>
      <Card title="Question by question" className="mt-6">
        <div className="space-y-3">
          {r.perQuestion.map((q, i) => (
            <details key={i} className="group rounded-xl ring-1 ring-zinc-200 open:bg-zinc-50 dark:ring-zinc-800 dark:open:bg-zinc-950" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
                <ScorePill score={q.score} />
                <span className="flex-1 text-sm font-semibold">{q.question}</span>
                <span className="text-zinc-400 transition group-open:rotate-180">⌄</span>
              </summary>
              <div className="space-y-3 px-4 pb-4 text-sm">
                <div>
                  <SectionLabel>Feedback</SectionLabel>
                  <p>{q.feedback}</p>
                </div>
                <div>
                  <SectionLabel>A stronger answer</SectionLabel>
                  <Markdown text={q.strongerAnswer} />
                </div>
              </div>
            </details>
          ))}
        </div>
      </Card>
      <details className="mt-6">
        <summary className="cursor-pointer text-sm font-semibold text-zinc-500">Full transcript</summary>
        <div className="mt-3 space-y-3">
          {session.transcript.map((t, i) => (
            <Bubble key={i} role={t.role} text={t.content} />
          ))}
        </div>
      </details>
    </>
  );
}
