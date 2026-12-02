import { useEffect, useState, type FormEvent } from "react";
import { api, type Role } from "../../api";
import { href, navigate } from "../../router";
import { Button, EmptyState, ErrorBox, Field, Icon, Input, Modal, PageHeader, Spinner, Textarea, cx, useAction } from "../../components/ui";

export function Roles() {
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    api.listRoles().then(setRoles).catch(() => setRoles([]));
  }, []);

  return (
    <>
      <PageHeader title="Open roles" subtitle="Screen candidates and run structured interviews with your local AI." actions={<Button icon="add" onClick={() => setAdding(true)}>New role</Button>} />
      {adding && <RoleForm onClose={() => setAdding(false)} onSaved={(r) => navigate(`/hire/roles/${r.id}`)} />}
      {roles === null ? (
        <Spinner />
      ) : roles.length === 0 ? (
        <EmptyState icon={<Icon name="work" className="text-3xl" />} title="No roles yet" body="Start by creating a role and pasting its job description. Candidates are screened against it." action={<Button onClick={() => setAdding(true)}>Create a role</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((r) => {
            const screened = r.candidates.filter((c) => c.screening);
            const top = screened.length ? Math.max(...screened.map((c) => c.screening!.score)) : null;
            return (
              <a key={r.id} href={href(`/hire/roles/${r.id}`)} className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200 transition hover:ring-brand-400 dark:bg-ink dark:ring-zinc-800">
                <h3 className="text-lg font-semibold">{r.title}</h3>
                <p className="mt-0.5 text-sm text-zinc-500">{[r.team, r.location].filter(Boolean).join(" · ") || "No team or location yet"}</p>
                <div className="mt-6 flex items-end justify-between">
                  <div>
                    <p className="text-3xl font-semibold tabular-nums">{r.candidates.length}</p>
                    <p className="text-sm text-zinc-500">{screened.length} screened</p>
                  </div>
                  {top != null && <TopPill score={top} />}
                </div>
              </a>
            );
          })}
        </div>
      )}
    </>
  );
}

export function RoleForm({ role, onClose, onSaved }: { role?: Role; onClose: () => void; onSaved: (r: Role) => void }) {
  const [form, setForm] = useState<Partial<Role>>({ title: "", team: "", location: "", description: "", ...role });
  const action = useAction();
  const set = (k: keyof Role) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.title?.trim()) return action.setError("Give the role a title.");
    const r = await action.run(() => (role ? api.updateRole(role.id, form) : api.addRole(form)));
    if (r) {
      onSaved(r);
      onClose();
    }
  }
  return (
    <Modal title={role ? "Edit role" : "New role"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox message={action.error} />
        <Field label="Title"><Input value={form.title} onChange={set("title")} autoFocus placeholder="e.g. Backend Engineer" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Team"><Input value={form.team} onChange={set("team")} placeholder="e.g. Payments" /></Field>
          <Field label="Location"><Input value={form.location} onChange={set("location")} placeholder="e.g. Bengaluru / Remote" /></Field>
        </div>
        <Field label="Job description" hint="(requirements drive the screening)">
          <Textarea rows={9} value={form.description} onChange={set("description")} placeholder="Responsibilities, must-have skills, nice-to-haves, experience level…" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={action.busy}>{role ? "Save" : "Create role"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function TopPill({ score }: { score: number }) {
  const tone =
    score >= 75
      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
      : score >= 50
        ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
        : "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300";
  return <span className={cx("rounded-full px-2.5 py-1 text-xs font-medium tabular-nums", tone)}>Top {Math.round(score)}</span>;
}
