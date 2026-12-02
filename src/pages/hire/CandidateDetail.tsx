import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, STAGES, type Candidate, type Role, type Stage } from "../../api";
import { href, navigate } from "../../router";
import { REC_COLOR } from "./RoleDetail";
import { Badge, BulletList, Button, Card, EmptyState, ErrorBox, Field, Icon, Input, PageHeader, ScorePill, ScoreRing, SectionLabel, Select, Spinner, Tabs, Textarea, cx, useAction } from "../../components/ui";

type Tab = "screening" | "kit" | "live" | "decision" | "resume";
const DECISION_COLOR = { "strong hire": "green", hire: "green", "lean no": "amber", "no hire": "red" } as const;

export function CandidateDetail({ roleId, candId }: { roleId: string; candId: string }) {
  const [role, setRole] = useState<Role | null>(null);
  const [cand, setCand] = useState<Candidate | null>(null);
  const [missing, setMissing] = useState(false);
  const [tab, setTab] = useState<Tab>("screening");
  const [question, setQuestion] = useState("");

  const load = useCallback(async () => {
    const r = (await api.listRoles()).find((x) => x.id === roleId);
    const c = r?.candidates.find((x) => x.id === candId);
    if (!r || !c) return setMissing(true);
    setRole(r);
    setCand(c);
  }, [roleId, candId]);
  useEffect(() => {
    load();
  }, [load]);

  if (missing) return <EmptyState title="Candidate not found" action={<a className="font-semibold text-brand-600" href={href(`/hire/roles/${roleId}`)}>Back to role</a>} />;
  if (!role || !cand) return <Spinner />;

  async function setStage(stage: Stage) {
    setCand(await api.updateCandidate(roleId, candId, { stage }));
  }
  async function remove() {
    if (!confirm(`Remove ${cand!.name} from this role?`)) return;
    await api.deleteCandidate(roleId, candId);
    navigate(`/hire/roles/${roleId}`);
  }
  const useQuestion = (q: string) => {
    setQuestion(q);
    setTab("live");
  };

  return (
    <>
      <a href={href(`/hire/roles/${roleId}`)} className="mb-1 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <Icon name="arrow_back" className="text-base" /> {role.title}
      </a>
      <PageHeader
        title={cand.name}
        subtitle={cand.email || undefined}
        actions={
          <>
            <Select value={cand.stage} onChange={(e) => setStage(e.target.value as Stage)} className="w-36 normal-case">
              {STAGES.map((s) => <option key={s}>{s}</option>)}
            </Select>
            <Button variant="danger" onClick={remove}>Remove</Button>
          </>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          ["screening", "Screening"],
          ["kit", "Interview kit"],
          ["live", "Live interview", cand.answers.length],
          ["decision", "Decision"],
          ["resume", "Resume"],
        ]}
      />
      <div className="mt-6">
        {tab === "screening" && <ScreeningTab role={role} cand={cand} onChange={setCand} />}
        {tab === "kit" && <KitTab role={role} cand={cand} onChange={setCand} onUse={useQuestion} />}
        {tab === "live" && <LiveTab role={role} cand={cand} onChange={setCand} question={question} setQuestion={setQuestion} />}
        {tab === "decision" && <DecisionTab role={role} cand={cand} onChange={setCand} />}
        {tab === "resume" && (
          <Card>
            <pre className="font-sans text-sm whitespace-pre-wrap">{cand.resume || "No resume text."}</pre>
          </Card>
        )}
      </div>
    </>
  );
}

type TabProps = { role: Role; cand: Candidate; onChange: (c: Candidate) => void };

function ScreeningTab({ role, cand, onChange }: TabProps) {
  const action = useAction();
  const s = cand.screening;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">Scores the resume against the role's requirements, with evidence for each must-have.</p>
        <Button onClick={() => action.run(async () => onChange(await api.screen(role.id, cand.id)))} loading={action.busy}>
          {s ? "Re-screen" : "Screen with AI"}
        </Button>
      </div>
      <ErrorBox message={action.error} />
      {s && (
        <>
          <Card>
            <div className="flex flex-wrap items-center gap-6">
              <ScoreRing score={s.score} size={92} inner="Fit" />
              <div className="min-w-60 flex-1">
                <Badge color={REC_COLOR[s.recommendation]}>{s.recommendation}</Badge>
                <p className="mt-2 text-sm">{s.summary}</p>
              </div>
            </div>
          </Card>
          <Card title="Requirements" padded={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-zinc-200 bg-zinc-50 text-xs text-zinc-500 uppercase dark:border-zinc-800 dark:bg-zinc-950">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold sm:px-6">Requirement</th>
                    <th className="px-3 py-2.5 font-semibold">Met</th>
                    <th className="px-5 py-2.5 font-semibold sm:px-6">Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {s.mustHaves.map((m, i) => (
                    <tr key={i}>
                      <td className="px-5 py-3 font-medium sm:px-6">{m.requirement}</td>
                      <td className="px-3 py-3">
                        <Badge color={m.met === "yes" ? "green" : m.met === "partial" ? "amber" : "red"}>{m.met}</Badge>
                      </td>
                      <td className="px-5 py-3 text-zinc-600 sm:px-6 dark:text-zinc-400">{m.evidence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="grid gap-6 sm:grid-cols-2">
            <Card title="Strengths"><BulletList items={s.strengths} tone="good" /></Card>
            <Card title="Concerns to probe"><BulletList items={s.concerns} tone="low" /></Card>
          </div>
        </>
      )}
    </div>
  );
}

function KitTab({ role, cand, onChange, onUse }: TabProps & { onUse: (q: string) => void }) {
  const action = useAction();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">Questions tailored to this candidate's resume and the gaps found in screening.</p>
        <Button onClick={() => action.run(async () => onChange(await api.kit(role.id, cand.id)))} loading={action.busy}>
          {cand.kit ? "Regenerate kit" : "Generate interview kit"}
        </Button>
      </div>
      <ErrorBox message={action.error} />
      {cand.kit?.questions.map((q, i) => (
        <Card key={i}>
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold">
              <span className="mr-2 text-brand-600">Q{i + 1}.</span>
              {q.question}
            </p>
            <Button variant="secondary" size="sm" icon="arrow_forward" onClick={() => onUse(q.question)}>Ask now</Button>
          </div>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div><SectionLabel>Why ask</SectionLabel><dd>{q.why}</dd></div>
            <div><SectionLabel className="text-emerald-600">Look for</SectionLabel><dd>{q.lookFor}</dd></div>
            <div><SectionLabel className="text-red-600">Red flags</SectionLabel><dd>{q.redFlags}</dd></div>
          </dl>
        </Card>
      ))}
    </div>
  );
}

function LiveTab({ role, cand, onChange, question, setQuestion }: TabProps & { question: string; setQuestion: (q: string) => void }) {
  const [notes, setNotes] = useState("");
  const action = useAction();
  const avg = cand.answers.length ? Math.round(cand.answers.reduce((a, x) => a + x.score, 0) / cand.answers.length) : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const c = await action.run(() => api.scoreAnswer(role.id, cand.id, question, notes));
    if (c) {
      onChange(c);
      setNotes("");
      setQuestion(c.answers.at(-1)?.followUp ?? "");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card title="Score an answer" className="lg:col-span-2">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Question you asked">
            <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Pick one from the kit, or type it" />
          </Field>
          {cand.kit && (
            <Select value="" onChange={(e) => e.target.value && setQuestion(e.target.value)} className="normal-case">
              <option value="">Choose from interview kit…</option>
              {cand.kit.questions.map((q, i) => <option key={i} value={q.question}>Q{i + 1}. {q.question.slice(0, 80)}</option>)}
            </Select>
          )}
          <Field label="Your notes on their answer">
            <Textarea rows={7} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Key points they made, examples given, what was missing…" />
          </Field>
          <ErrorBox message={action.error} />
          <Button type="submit" className="w-full" loading={action.busy} disabled={!question.trim() || !notes.trim()}>
            Score answer
          </Button>
        </form>
      </Card>
      <div className="space-y-4 lg:col-span-3">
        <div className="flex items-center justify-between">
          <SectionLabel className="mb-0">Scored answers</SectionLabel>
          {avg != null && <span className="text-sm">Average <ScorePill score={avg} /></span>}
        </div>
        {cand.answers.length === 0 && <EmptyState title="No answers scored yet" body="Ask a question, jot down what the candidate says, and the AI scores it and suggests a follow-up." />}
        {cand.answers.map((a, i) => (
          <Card key={i}>
            <div className="flex items-start gap-3">
              <ScorePill score={a.score} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{a.question}</p>
                <p className="mt-2 text-zinc-600 dark:text-zinc-400">{a.assessment}</p>
                <button onClick={() => setQuestion(a.followUp)} className={cx("mt-3 block text-left text-sm font-medium text-brand-600 hover:underline")}>
                  Follow up: “{a.followUp}”
                </button>
              </div>
              <button
                onClick={async () => onChange(await api.deleteAnswer(role.id, cand.id, i))}
                className="text-zinc-400 hover:text-red-600"
                aria-label="Delete scored answer"
              >
                ✕
              </button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function DecisionTab({ role, cand, onChange }: TabProps) {
  const action = useAction();
  const d = cand.decision;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">Combines the screening and scored interview answers into a hiring recommendation. You make the final call.</p>
        <Button onClick={() => action.run(async () => onChange(await api.decision(role.id, cand.id)))} loading={action.busy}>
          {d ? "Re-evaluate" : "Get recommendation"}
        </Button>
      </div>
      <ErrorBox message={action.error} />
      {d && (
        <>
          <Card>
            <Badge color={DECISION_COLOR[d.recommendation]}>{d.recommendation}</Badge>
            <p className="mt-3 text-sm leading-6">{d.rationale}</p>
            <p className="mt-3 text-xs text-zinc-500">Generated {new Date(d.decidedAt).toLocaleString()}</p>
          </Card>
          <div className="grid gap-6 sm:grid-cols-2">
            <Card title="Risks"><BulletList items={d.risks} tone="mid" /></Card>
            <Card title="Next steps"><BulletList items={d.nextSteps} /></Card>
          </div>
        </>
      )}
    </div>
  );
}
