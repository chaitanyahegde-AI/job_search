import { useEffect, useState } from "react";
import { api, type ResumeReview } from "../../api";
import { useApp } from "../../state";
import { Badge, BulletList, Button, Card, CopyButton, EmptyState, ErrorBox, FileDrop, PageHeader, ScoreBar, ScoreRing, SectionLabel, Textarea, useAction } from "../../components/ui";

export function ResumeStudio() {
  const { profile, setProfile } = useApp();
  const [text, setText] = useState(profile?.resume ?? "");
  const [review, setReview] = useState<ResumeReview | null>(null);
  const upload = useAction();
  const save = useAction();
  const ai = useAction();
  const dirty = profile ? text !== profile.resume : false;

  useEffect(() => {
    if (profile && !text) setText(profile.resume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);
  useEffect(() => {
    api.getResumeReview().then(setReview).catch(() => {});
  }, []);

  async function onFiles(files: File[]) {
    const t = await upload.run(() => api.parseResume(files[0]));
    if (t && profile) {
      setText(t);
      setProfile(await api.saveProfile({ ...profile, resume: t }));
    }
  }

  async function saveAndReview() {
    if (!profile) return;
    if (dirty) {
      const p = await save.run(() => api.saveProfile({ ...profile, resume: text }));
      if (!p) return;
      setProfile(p);
    }
    const r = await ai.run(api.reviewResume);
    if (r) setReview(r);
  }

  return (
    <>
      <PageHeader title="Resume studio" subtitle="Upload your resume, then get an honest recruiter-and-ATS review with concrete rewrites." />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Your resume">
            <div className="space-y-4">
              <FileDrop onFiles={onFiles} label="Upload your resume" busy={upload.busy} />
              <ErrorBox message={upload.error || save.error} />
              <Textarea rows={16} value={text} onChange={(e) => setText(e.target.value)} placeholder="…or paste your resume text here" className="font-mono text-xs leading-5" />
              <div className="flex flex-wrap justify-end gap-2">
                {dirty && (
                  <Button variant="secondary" loading={save.busy} onClick={() => profile && save.run(async () => setProfile(await api.saveProfile({ ...profile, resume: text })))}>
                    Save
                  </Button>
                )}
                <Button onClick={saveAndReview} loading={ai.busy} disabled={!text.trim()}>
                  {review ? "Review again" : "Review my resume"}
                </Button>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-3">
          <ErrorBox message={ai.error} />
          {!review && !ai.busy && <EmptyState icon="📄" title="No review yet" body="Upload or paste your resume, then click Review my resume. Reviews run on your local AI, so you can re-run them as often as you like." />}
          {ai.busy && !review && <Card><p className="text-sm text-zinc-500">Reviewing… local models can take 20–60 seconds on a laptop.</p></Card>}
          {review && <ReviewView review={review} />}
        </div>
      </div>
    </>
  );
}

function ReviewView({ review: r }: { review: ResumeReview }) {
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-6">
          <ScoreRing score={r.overallScore} size={88} label="Overall" />
          <ScoreRing score={r.atsScore} size={88} label="ATS" />
          <p className="min-w-60 flex-1 text-sm text-zinc-700 dark:text-zinc-300">{r.summary}</p>
        </div>
      </Card>
      <div className="grid gap-6 sm:grid-cols-2">
        <Card title="Strengths"><BulletList items={r.strengths} tone="good" /></Card>
        <Card title="Weaknesses"><BulletList items={r.weaknesses} tone="low" /></Card>
      </div>
      <Card title="Section by section">
        <ul className="space-y-4">
          {r.sectionFeedback.map((s) => (
            <li key={s.section}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-semibold">{s.section}</span>
                <span className="font-semibold tabular-nums">{s.score}</span>
              </div>
              <ScoreBar score={s.score} />
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">{s.feedback}</p>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Stronger bullets">
        <ul className="space-y-3">
          {r.rewrittenBullets.map((b, i) => (
            <li key={i} className="rounded-xl p-4 ring-1 ring-zinc-200 dark:ring-zinc-800">
              <p className="text-sm text-zinc-500 line-through decoration-zinc-400">{b.original}</p>
              <div className="mt-2 flex items-start justify-between gap-3">
                <p className="text-sm font-medium">{b.improved}</p>
                <CopyButton text={b.improved} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <div className="grid gap-6 sm:grid-cols-2">
        <Card title="Keywords to add">
          <div className="flex flex-wrap gap-1.5">{r.keywordsToAdd.length ? r.keywordsToAdd.map((k) => <Badge key={k} color="brand">{k}</Badge>) : <span className="text-sm text-zinc-500">None</span>}</div>
        </Card>
        <Card title="Missing sections">
          <BulletList items={r.missingSections} empty="None, all the usual sections are there." tone="mid" />
        </Card>
      </div>
      <SectionLabel className="text-right normal-case">Reviewed {new Date(r.reviewedAt).toLocaleString()}</SectionLabel>
    </>
  );
}
