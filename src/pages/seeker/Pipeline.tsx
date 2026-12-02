import { useState, type FormEvent } from "react";
import { api, STATUSES, type Job, type JobStatus } from "../../api";
import { useApp } from "../../state";
import { Button, EmptyState, ErrorBox, Field, Input, Modal, PageHeader, ScorePill, Textarea, cx } from "../../components/ui";

const DOT: Record<JobStatus, string> = {
  saved: "bg-zinc-400",
  applied: "bg-sky-500",
  interview: "bg-violet-500",
  offer: "bg-emerald-500",
  rejected: "bg-red-500",
};

export function Pipeline() {
  const { jobs, upsertJob, openJob } = useApp();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const q = filter.toLowerCase();
  const shown = jobs.filter((j) => !q || `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(q));

  async function move(id: string, status: JobStatus) {
    const job = jobs.find((j) => j.id === id);
    if (!job || job.status === status) return;
    upsertJob({ ...job, status });
    upsertJob(await api.updateJob(id, { status }));
  }

  return (
    <>
      <PageHeader
        title="Applications"
        subtitle="Drag cards between stages. Open a card for fit analysis, research and a cover letter."
        actions={
          <>
            <Input placeholder="Filter…" value={filter} onChange={(e) => setFilter(e.target.value)} className="w-44" />
            <Button icon="add" onClick={() => setAdding(true)}>Add job</Button>
          </>
        }
      />
      {adding && <AddJob onClose={() => setAdding(false)} />}
      {jobs.length === 0 ? (
        <EmptyState icon={<span className="icon text-3xl">work</span>} title="No applications yet" body="Add a job you're interested in, or use Find jobs to discover some." action={<Button onClick={() => setAdding(true)}>Add your first job</Button>} />
      ) : (
        <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
          {STATUSES.map((s) => {
            const col = shown.filter((j) => j.status === s);
            return (
              <div
                key={s}
                className="flex w-72 shrink-0 snap-start flex-col gap-3 rounded-2xl bg-zinc-100 p-3 dark:bg-ink"
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragId) move(dragId, s);
                  setDragId(null);
                }}
              >
                <div className="flex items-center gap-2 px-1 text-sm font-semibold capitalize">
                  <span className={cx("size-2 rounded-full", DOT[s])} />
                  {s}
                  <span className="ml-auto text-zinc-500">{col.length}</span>
                </div>
                {col.map((j) => (
                  <JobCard key={j.id} job={j} onOpen={() => openJob(j.id)} onDrag={() => setDragId(j.id)} onMove={(st) => move(j.id, st)} />
                ))}
                {!col.length && <div className="rounded-xl border-2 border-dashed border-zinc-300 py-6 text-center text-xs text-zinc-500 dark:border-zinc-700">Drop here</div>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function JobCard({ job, onOpen, onDrag, onMove }: { job: Job; onOpen: () => void; onDrag: () => void; onMove: (s: JobStatus) => void }) {
  return (
    <article draggable onDragStart={onDrag} onClick={onOpen} className="cursor-pointer rounded-xl bg-white p-3.5 shadow-sm ring-1 ring-zinc-200 transition hover:ring-brand-400 dark:bg-zinc-950 dark:ring-zinc-800">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold">{job.title}</p>
        {job.analysis && <ScorePill score={job.analysis.matchScore} />}
      </div>
      <p className="mt-0.5 text-sm text-zinc-500">{job.company}</p>
      {job.location && <p className="text-xs text-zinc-400">{job.location}</p>}
      <select
        value={job.status}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onMove(e.target.value as JobStatus)}
        aria-label="Stage"
        className="mt-2 rounded-md border-0 bg-zinc-100 py-0.5 pr-7 pl-2 text-xs capitalize ring-0 dark:bg-zinc-800"
      >
        {STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </article>
  );
}

export function AddJob({ onClose, initial }: { onClose: () => void; initial?: Partial<Job> }) {
  const { upsertJob, openJob } = useApp();
  const [form, setForm] = useState<Partial<Job>>({ title: "", company: "", url: "", location: "", salary: "", description: "", ...initial });
  const [error, setError] = useState("");
  const set = (k: keyof Job) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.title?.trim() || !form.company?.trim()) return setError("Title and company are required.");
    try {
      const job = await api.addJob(form);
      upsertJob(job);
      onClose();
      openJob(job.id);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Modal title="Add a job" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <ErrorBox message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title">
            <Input value={form.title} onChange={set("title")} autoFocus />
          </Field>
          <Field label="Company">
            <Input value={form.company} onChange={set("company")} />
          </Field>
          <Field label="Location">
            <Input value={form.location} onChange={set("location")} />
          </Field>
          <Field label="Salary">
            <Input value={form.salary} onChange={set("salary")} />
          </Field>
        </div>
        <Field label="Posting URL">
          <Input value={form.url} onChange={set("url")} placeholder="https://…" />
        </Field>
        <Field label="Job description" hint="(paste the full text for the best analysis)">
          <Textarea rows={7} value={form.description} onChange={set("description")} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Add</Button>
        </div>
      </form>
    </Modal>
  );
}
