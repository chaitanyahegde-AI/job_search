import { useState, type ReactNode } from "react";
import { useApp } from "../state";
import { href } from "../router";
import { Logo } from "../components/Logo";
import { Icon, ThemeToggle, cx } from "../components/ui";

type NavItem = { id: string; label: string; icon: string };

const SEEKER: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "resume", label: "Resume studio", icon: "description" },
  { id: "interview", label: "AI interviews", icon: "mic" },
  { id: "practice", label: "Coding practice", icon: "code" },
  { id: "pipeline", label: "Applications", icon: "work" },
  { id: "discover", label: "Find jobs", icon: "search" },
  { id: "research", label: "Company research", icon: "apartment" },
  { id: "coach", label: "AI coach", icon: "psychology" },
  { id: "profile", label: "Profile", icon: "person" },
];

const HIRE: NavItem[] = [{ id: "roles", label: "Open roles", icon: "work" }];

export function Shell({ mode, page, focus, children }: { mode: "seeker" | "hire"; page: string; focus?: boolean; children: ReactNode }) {
  const { status } = useApp();
  const [open, setOpen] = useState(false);
  const nav = mode === "seeker" ? SEEKER : HIRE;
  const base = mode === "seeker" ? "/app" : "/hire";

  // Focus mode (live interview): no sidebar, the page supplies its own top bar.
  if (focus) return <div className="min-h-dvh">{children}</div>;

  const sidebar = (
    <div className="flex h-full flex-col gap-6 px-4 py-5">
      <div className="flex items-center justify-between px-1">
        <a href={href("/")}>
          <Logo />
        </a>
        <ThemeToggle />
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-full bg-zinc-100 p-1 text-xs font-medium dark:bg-zinc-800">
        {(
          [
            ["seeker", "/app", "Job seeker"],
            ["hire", "/hire", "Hiring"],
          ] as const
        ).map(([m, to, label]) => (
          <a
            key={m}
            href={href(to)}
            className={cx("rounded-full px-2 py-1.5 text-center transition", mode === m ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-950 dark:text-zinc-50" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200")}
          >
            {label}
          </a>
        ))}
      </div>
      <nav className="flex flex-col gap-0.5">
        {nav.map((n) => (
          <a
            key={n.id}
            href={href(`${base}/${n.id}`)}
            onClick={() => setOpen(false)}
            className={cx(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
              page === n.id ? "bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50",
            )}
          >
            <Icon name={n.icon} filled={page === n.id} />
            {n.label}
          </a>
        ))}
      </nav>
      <div className="mt-auto space-y-3">
        <EnginePill />
        <UserCard />
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-zinc-200 bg-white lg:block dark:border-zinc-800 dark:bg-ink">{sidebar}</aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/90 px-4 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-ink/90">
        <a href={href("/")}>
          <Logo />
        </a>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button onClick={() => setOpen(true)} className="grid size-9 place-items-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Open menu">
            <Icon name="menu" />
          </button>
        </div>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-zinc-950/40 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-72 bg-white shadow-xl dark:bg-ink" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {status && !status.health.ok && <SetupBanner message={status.health.message} />}
        {children}
      </main>
    </div>
  );
}

function UserCard() {
  const { user, logout } = useApp();
  if (!user) return null;
  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase() || "?";
  return (
    <div className="flex items-center gap-3 rounded-xl px-1 py-1">
      <a href={href("/app/profile")} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" title="Your profile">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-brand text-sm font-semibold text-white">{initials}</span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{user.name}</span>
          <span className="block truncate text-xs text-zinc-500">{user.email}</span>
        </span>
      </a>
      <button onClick={logout} className="grid size-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100" aria-label="Log out" title="Log out">
        <Icon name="logout" className="text-lg" />
      </button>
    </div>
  );
}

function EnginePill() {
  const { status } = useApp();
  if (!status) return null;
  const ok = status.health.ok;
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center gap-2 font-medium">
        <span className={cx("size-2 rounded-full", ok ? "bg-emerald-500" : "bg-amber-500")} />
        {status.local ? "Local AI" : "Cloud AI"} · {ok ? "ready" : "setup needed"}
      </div>
      <div className="mt-1 truncate font-mono text-zinc-500" title={status.model}>
        {status.model}
        {status.local && " · unlimited"}
      </div>
      <div className="mt-0.5 text-zinc-500">Web search: {status.webProvider ?? "off"}</div>
    </div>
  );
}

export function SetupBanner({ message }: { message?: string }) {
  const { refreshStatus } = useApp();
  const cmd = message?.match(/Run: (.+)$/)?.[1];
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
      <div className="flex gap-3">
        <Icon name="warning" className="text-amber-600" />
        <div>
          <p className="font-semibold">AI engine needs setup</p>
          <p className="mt-1">{message}</p>
          {cmd && <code className="mt-2 inline-block rounded bg-amber-100 px-2 py-1 font-mono text-xs dark:bg-amber-900/50">{cmd}</code>}
          {!cmd && (
            <p className="mt-1">
              Get it free at{" "}
              <a className="font-semibold underline" href="https://ollama.com/download" target="_blank" rel="noopener noreferrer">
                ollama.com/download
              </a>
              .
            </p>
          )}
        </div>
      </div>
      <button onClick={refreshStatus} className="rounded-lg bg-amber-100 px-3 py-1.5 font-semibold hover:bg-amber-200 dark:bg-amber-900/60 dark:hover:bg-amber-900">
        Check again
      </button>
    </div>
  );
}
