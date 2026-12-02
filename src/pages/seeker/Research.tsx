import { useState, type FormEvent } from "react";
import { useApp } from "../../state";
import { Button, Card, ErrorBox, Field, Input, Markdown, PageHeader, Sources, Spinner, useStream } from "../../components/ui";

export function Research() {
  const { jobs, status } = useApp();
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [focus, setFocus] = useState("");
  const s = useStream();
  const companies = [...new Set(jobs.map((j) => j.company))].slice(0, 8);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (company.trim()) s.run("/api/ai/research", { company, role, focus });
  }

  return (
    <>
      <PageHeader
        title="Company research"
        subtitle={status?.webProvider ? "A web-sourced briefing: news, culture, interview process, pay signals and how to pitch yourself." : "A briefing from your local AI's knowledge. Add a cloud API key for live, web-sourced research."}
      />
      <Card>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Company"><Input required value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Zerodha" /></Field>
          <Field label="Role" hint="(optional)"><Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Backend Engineer" /></Field>
          <Field label="Focus" hint="(optional)" className="sm:col-span-2"><Input value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. work-life balance, tech stack" /></Field>
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <div className="flex flex-wrap gap-1.5">
              {companies.map((c) => (
                <button type="button" key={c} onClick={() => setCompany(c)} className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700">
                  {c}
                </button>
              ))}
            </div>
            <Button type="submit" loading={s.running}>Research</Button>
          </div>
        </form>
      </Card>
      <div className="mt-6 space-y-4">
        <ErrorBox message={s.error} />
        {(s.text || s.running) && (
          <Card title={company} actions={s.running && <Button variant="ghost" size="sm" onClick={s.stop}>Stop</Button>}>
            {s.status && <Spinner label={s.status} className="mb-3 text-zinc-500" />}
            <Sources sources={s.sources} />
            <Markdown text={s.text} className="mt-3" />
          </Card>
        )}
      </div>
    </>
  );
}
