import { useEffect, useState } from "react";
import { api, type Profile } from "../api";
import type { AppCtx } from "../App";
import { ErrorBox } from "../ui";

export function ProfilePage({ ctx }: { ctx: AppCtx }) {
  const [form, setForm] = useState<Profile | null>(ctx.profile);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!form && ctx.profile) setForm(ctx.profile);
  }, [ctx.profile, form]);

  if (!form) return null;
  const set = (k: keyof Profile) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function save() {
    setError("");
    try {
      ctx.setProfile(await api.saveProfile(form!));
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function loadFile(file: File) {
    if (!/\.(txt|md)$/i.test(file.name)) return setError("Upload a .txt or .md file, or paste your resume text.");
    setForm({ ...form!, resume: await file.text() });
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Your profile</h1>
          <p className="muted">Every AI feature reads this. The more specific it is, the sharper the suggestions.</p>
        </div>
        <div className="row">
          {saved && <span className="muted">Saved ✓</span>}
          <button className="btn primary" onClick={save}>
            Save profile
          </button>
        </div>
      </header>
      <ErrorBox message={error} />
      <div className="card form-grid">
        <label>
          Name<input className="input" value={form.name} onChange={set("name")} />
        </label>
        <label>
          Headline<input className="input" value={form.headline} onChange={set("headline")} placeholder="e.g. CS grad building AI products" />
        </label>
        <label>
          Target roles<input className="input" value={form.targetRoles} onChange={set("targetRoles")} placeholder="ML Engineer, AI Engineer, Backend" />
        </label>
        <label>
          Locations<input className="input" value={form.locations} onChange={set("locations")} placeholder="Bengaluru, Remote" />
        </label>
        <label className="span-2">
          Preferences &amp; constraints
          <input className="input" value={form.preferences} onChange={set("preferences")} placeholder="Min salary, visa needs, company size, industries to avoid…" />
        </label>
        <label className="span-2">
          <span className="row between">
            <span>Resume</span>
            <span className="file-pick">
              Load .txt / .md
              <input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={(e) => e.target.files?.[0] && loadFile(e.target.files[0])} />
            </span>
          </span>
          <textarea className="input mono" rows={18} value={form.resume} onChange={set("resume")} placeholder="Paste your full resume text: experience, projects, skills, education." />
        </label>
      </div>
    </div>
  );
}
