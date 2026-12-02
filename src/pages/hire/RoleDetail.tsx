import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, STAGES, type Candidate, type Role, type Stage } from "../../api";
import { href, navigate } from "../../router";
import { RoleForm } from "./Roles";
import { Badge, Button, Card, EmptyState, ErrorBox, Field, FileDrop, Icon, Input, Markdown, Modal, PageHeader, ScorePill, Select, Spinner, Textarea, cx, useAction } from "../../components/ui";

export const REC_COLOR = { "strong yes": "green", yes: "green", maybe: "amber", no: "red" } as const;

/** Best-effort candidate name: first short line of the resume, else the file name. */
function guessName(text: string, filename: string) {
  const first = text.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  if (first.length > 2 && first.length <= 40 && /^[\p{L} .'-]+$/u.test(first)) return first;
  return filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\b(resume|cv)\b/gi, "").trim() || "Unnamed candidate";
}

export function RoleDetail({ roleId }: { roleId: string }) {
  const [role, setRole] = useState<Role | null>(null);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [manual, setManual] = useState(false);
  const [progress, setProgress] = useState("");
  const upload = useAction();
  const bulk = useAction();

  const load = useCallback(async () => {
    const roles = await api.listRoles();
    const r = roles.find((x) => x.id === roleId);
    r ? setRole(r) : setMissing(true);
  }, [roleId]);
  useEffect(() => {
    load();
  }, [load]);

  if (missing) return <EmptyState title="Role not found" action={<a className="font-semibold text-brand-600" href={href("/hire")}>Back to roles</a>} />;
  if (!role) return <Spinner />;

  async function onFiles(files: File[]) {
    await upload.run(async () => {
      const errors: string[] = [];
      for (const [i, f] of files.entries()) {
        setProgress(`Reading ${i + 1} of ${files.length}: ${f.name}`);
        try {
          const text = await api.parseResume(f);
          await api.addCandidate(role!.id, { name: guessName(text, f.name), resume: text });
        } catch (e) {
          errors.push(`${f.name}: ${(e as Error).message}`);
        }
      }
      setProgress("");
      await load();
      if (errors.length) throw new Error(errors.join("\n"));
    });
  }

  async function screenAll() {
    const todo = role!.candidates.filter((c) => !c.screening && c.resume.trim());
    await bulk.run(async () => {
      for (const [i, c] of todo.entries()) {
        setProgress(`Screening ${i + 1} of ${todo.length}: ${c.name}`);
        await api.screen(role!.id, c.id);
        await load();
      }
      setProgress("");
    });
    setProgress("");
  }

  async function setStage(c: Candidate, stage: Stage) {
    await api.updateCandidate(role!.id, c.id, { stage });
    load();
  }

  async function removeRole() {
    if (!confirm(`Delete the role "${role!.title}" and all its candidates?`)) return;
    await api.deleteRole(role!.id);
    navigate("/hire");
  }

  const sorted = [...role.candidates].sort((a, b) => (b.screening?.score ?? -1) - (a.screening?.score ?? -1));
  const unscreened = role.candidates.filter((c) => !c.screening).length;

  return (
    <>
      <a href={href("/hire")} className="mb-1 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <Icon name="arrow_back" className="text-base" /> Open roles
      </a>
      <PageHeader
        title={role.title}
        subtitle={[role.team, role.location].filter(Boolean).join(" · ") || undefined}
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditing(true)}>Edit role</Button>
            <Button variant="danger" onClick={removeRole}>Delete</Button>
          </>
        }
      />
      {editing && <RoleForm role={role} onClose={() => setEditing(false)} onSaved={setRole} />}
      {manual && <ManualCandidate role={role} onClose={() => setManual(false)} onSaved={load} />}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card
            title={`Candidates (${role.candidates.length})`}
            actions={
              <>
                <Button variant="secondary" size="sm" onClick={() => setManual(true)}>Add manually</Button>
                {unscreened > 0 && (
                  <Button size="sm" icon="auto_awesome" onClick={screenAll} loading={bulk.busy}>
                    Screen {unscreened} with AI
                  </Button>
                )}
              </>
            }
          >
            <div className="space-y-4">
              <FileDrop multiple compact={role.candidates.length > 0} onFiles={onFiles} label="Drop resumes here to add candidates" busy={upload.busy} />
              {progress && <Spinner label={progress} className="text-zinc-500" />}
              <ErrorBox message={upload.error || bulk.error} />
              {sorted.length === 0 ? (
                <p className="text-center text-sm text-zinc-500">No candidates yet.</p>
              ) : (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {sorted.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-3 py-4">
                      <a href={href(`/hire/roles/${role.id}/${c.id}`)} className="group flex min-w-0 flex-1 items-start gap-3">
                        <span className={cx("grid size-10 shrink-0 place-items-center rounded-full text-sm font-medium", c.screening ? "bg-brand-50 text-brand-600 dark:bg-brand-900/50 dark:text-brand-200" : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300")}>
                          {c.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold group-hover:text-brand-600 dark:group-hover:text-brand-300">{c.name}</span>
                          <span className="line-clamp-2 text-sm text-zinc-500">{c.screening?.summary ?? "Pending AI screening"}</span>
                        </span>
                      </a>
                      {c.screening && <Badge color={REC_COLOR[c.screening.recommendation]}>{c.screening.recommendation}</Badge>}
                      {c.screening ? <ScorePill score={c.screening.score} /> : <Badge>unscreened</Badge>}
                      <Select value={c.stage} onChange={(e) => setStage(c, e.target.value as Stage)} className="w-32 py-1.5 text-sm normal-case">
                        {STAGES.map((s) => <option key={s}>{s}</option>)}
                      </Select>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </div>
        <Card title="Job description">
          {role.description ? <Markdown text={role.description} /> : <p className="text-sm text-zinc-500">No description yet. Add one so screening knows what to look for.</p>}
        </Card>
      </div>
    </>
  );
}

function ManualCandidate({ role, onClose, onSaved }: { role: Role; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [resume, setResume] = useState("");
  const action = useAction();
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return action.setError("Enter the candidate's name.");
    const c = await action.run(() => api.addCandidate(role.id, { name, email, resume }));
    if (c) {
      onSaved();
      onClose();
    }
  }
  return (
    <Modal title="Add a candidate" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox message={action.error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          <Field label="Email" hint="(optional)"><Input value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        </div>
        <Field label="Resume text"><Textarea rows={8} value={resume} onChange={(e) => setResume(e.target.value)} /></Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={action.busy}>Add</Button>
        </div>
      </form>
    </Modal>
  );
}
