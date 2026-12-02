import { useState, type FormEvent } from "react";
import { useApp } from "../state";
import { href, navigate } from "../router";
import { Logo } from "../components/Logo";
import { Button, ErrorBox, Field, Icon, Input, ThemeToggle, cx } from "../components/ui";

/** Log in / sign up. `after` is where to go on success (defaults to staying on the current page). */
export function AuthPage({ initial = "login", after }: { initial?: "login" | "signup"; after?: string }) {
  const { login, signup } = useApp();
  const [mode, setMode] = useState(initial);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") await signup(name, email, password);
      else await login(email, password);
      if (after) navigate(after);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      {/* brand panel */}
      <aside className="relative isolate hidden overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-violet-brand p-12 text-white lg:flex lg:flex-col">
        <div className="dot-grid absolute inset-0 -z-10 opacity-40 invert [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="absolute -right-24 -bottom-24 -z-10 size-96 rounded-full bg-fuchsia-400/30 blur-3xl" />
        <a href={href("/")} className="inline-flex items-center gap-2.5 text-lg font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-white/15 ring-1 ring-white/25">
            <Icon name="search" className="text-lg" />
          </span>
          ShadowMe
        </a>
        <div className="mt-auto max-w-md">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">Your interview prep and hiring, in one private workspace.</h2>
          <ul className="mt-8 space-y-4 text-brand-50">
            {[
              ["record_voice_over", "Practise with an AI interviewer tailored to your resume"],
              ["code", "Get LeetCode and HackerRank problems picked for your target roles"],
              ["fact_check", "Screen candidates and score interviews with evidence"],
              ["lock", "Runs on your own computer, with no API keys and no limits"],
            ].map(([icon, t]) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon name={icon} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-12 text-sm text-brand-100/80">Your account and data are stored on this computer.</p>
      </aside>

      {/* form */}
      <main className="flex flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between">
          <a href={href("/")} className="lg:invisible">
            <Logo />
          </a>
          <ThemeToggle />
        </div>
        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <h1 className="text-3xl font-semibold tracking-tight">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
          <p className="mt-2 text-sm text-zinc-500">{mode === "login" ? "Log in to see your resume, interviews and progress." : "It's free. Your data stays on this computer."}</p>

          <div className="mt-8 grid grid-cols-2 gap-1 rounded-full bg-zinc-100 p-1 text-sm font-medium dark:bg-zinc-800">
            {(
              [
                ["login", "Log in"],
                ["signup", "Sign up"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className={cx("rounded-full py-1.5 transition", mode === m ? "bg-white shadow-sm dark:bg-zinc-950" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200")}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <Field label="Full name">
                <Input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chaitanya Hegde" required autoFocus />
              </Field>
            )}
            <Field label="Email">
              <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required autoFocus={mode === "login"} />
            </Field>
            <Field label="Password" hint={mode === "signup" ? "(at least 8 characters)" : undefined}>
              <div className="relative">
                <Input
                  type={show ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === "signup" ? 8 : undefined}
                  className="pr-10"
                />
                <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 grid w-10 place-items-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100" aria-label={show ? "Hide password" : "Show password"}>
                  <Icon name={show ? "visibility_off" : "visibility"} className="text-lg" />
                </button>
              </div>
            </Field>
            <ErrorBox message={error} />
            <Button type="submit" size="lg" className="w-full" loading={busy}>
              {mode === "login" ? "Log in" : "Create account"}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-zinc-500">
            {mode === "login" ? "New here? " : "Already have an account? "}
            <button type="button" className="font-medium text-brand-600 dark:text-brand-300" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
              {mode === "login" ? "Create an account" : "Log in"}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
