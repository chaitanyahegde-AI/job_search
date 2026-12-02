import { useEffect, useState } from "react";
import { api, type Profile } from "../../api";
import { useApp } from "../../state";
import { href } from "../../router";
import { Button, Card, ErrorBox, Field, Input, PageHeader, useAction } from "../../components/ui";

export function ProfilePage() {
  const { profile, setProfile } = useApp();
  const [form, setForm] = useState<Profile | null>(profile);
  const [saved, setSaved] = useState(false);
  const action = useAction();

  useEffect(() => {
    if (!form && profile) setForm(profile);
  }, [profile, form]);
  if (!form) return null;
  const set = (k: keyof Profile) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function save() {
    const p = await action.run(() => api.saveProfile(form!));
    if (p) {
      setProfile(p);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
  }

  return (
    <>
      <PageHeader
        title="Profile"
        subtitle="Every AI feature reads this. The more specific it is, the sharper the advice."
        actions={
          <>
            {saved && <span className="text-sm text-zinc-500">Saved ✓</span>}
            <Button onClick={save} loading={action.busy}>Save profile</Button>
          </>
        }
      />
      <ErrorBox message={action.error} />
      <Card>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name"><Input value={form.name} onChange={set("name")} /></Field>
          <Field label="Headline"><Input value={form.headline} onChange={set("headline")} placeholder="e.g. CS grad building AI products" /></Field>
          <Field label="Target roles" hint="(comma-separated)"><Input value={form.targetRoles} onChange={set("targetRoles")} placeholder="ML Engineer, Backend Engineer" /></Field>
          <Field label="Locations"><Input value={form.locations} onChange={set("locations")} placeholder="Bengaluru, Remote" /></Field>
          <Field label="Preferences & constraints" className="sm:col-span-2">
            <Input value={form.preferences} onChange={set("preferences")} placeholder="Minimum salary, company size, industries to avoid…" />
          </Field>
        </div>
        <p className="mt-6 text-sm text-zinc-500">
          Your resume lives in the <a className="font-semibold text-brand-600" href={href("/app/resume")}>Resume studio</a>
          {form.resume ? ` (${form.resume.split(/\s+/).length} words saved).` : " (not added yet)."}
        </p>
      </Card>
    </>
  );
}
