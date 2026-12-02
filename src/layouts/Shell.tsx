import { useState, type ReactNode } from "react";
import { useApp } from "../state";
import { href } from "../router";
import { Logo } from "../components/Logo";
import { cx } from "../components/ui";

type NavItem = { id: string; label: string; icon: string };

const SEEKER: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { id: "resume", label: "Resume studio", icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
  { id: "interview", label: "AI interviews", icon: "M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" },
  { id: "pipeline", label: "Applications", icon: "M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" },
  { id: "discover", label: "Find jobs", icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" },
  { id: "research", label: "Company research", icon: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" },
  { id: "coach", label: "AI coach", icon: "M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" },
  { id: "profile", label: "Profile", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
];

const HIRE: NavItem[] = [
  { id: "roles", label: "Open roles", icon: "M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" },
];

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg className={cx("size-5 shrink-0", className)} fill="none" viewBox="0 0 24 24" strokeWidth={1.7} stroke="currentColor" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

export function Shell({ mode, page, children }: { mode: "seeker" | "hire"; page: string; children: ReactNode }) {
  const { status } = useApp();
  const [open, setOpen] = useState(false);
  const nav = mode === "seeker" ? SEEKER : HIRE;
  const base = mode === "seeker" ? "/app" : "/hire";

  const sidebar = (
    <div className="flex h-full flex-col gap-6 px-4 py-5">
      <a href={href("/")} className="px-2">
        <Logo />
      </a>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 text-xs font-semibold dark:bg-zinc-800">
        <a href={href("/app")} className={cx("rounded-lg px-2 py-1.5 text-center transition", mode === "seeker" ? "bg-white shadow-sm dark:bg-zinc-950" : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200")}>
          Job seeker
        </a>
        <a href={href("/hire")} className={cx("rounded-lg px-2 py-1.5 text-center transition", mode === "hire" ? "bg-white shadow-sm dark:bg-zinc-950" : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200")}>
          Hiring
        </a>
      </div>
      <nav className="flex flex-col gap-0.5">
        {nav.map((n) => (
          <a
            key={n.id}
            href={href(`${base}/${n.id}`)}
            onClick={() => setOpen(false)}
            className={cx(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
              page === n.id ? "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100",
            )}
          >
            <Icon d={n.icon} />
            {n.label}
          </a>
        ))}
      </nav>
      <div className="mt-auto">
        <EnginePill />
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-zinc-200 bg-white lg:block dark:border-zinc-800 dark:bg-zinc-900">{sidebar}</aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-900/90">
        <a href={href("/")}>
          <Logo />
        </a>
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Open menu">
          <Icon d="M4 6h16M4 12h16M4 18h16" />
        </button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-zinc-950/40 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-72 bg-white shadow-xl dark:bg-zinc-900" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        {status && !status.health.ok && <SetupBanner message={status.health.message} />}
        {children}
      </main>
    </div>
  );
}

function EnginePill() {
  const { status } = useApp();
  if (!status) return null;
  const ok = status.health.ok;
  return (
    <div className="rounded-xl bg-zinc-50 p-3 text-xs ring-1 ring-zinc-200 dark:bg-zinc-950 dark:ring-zinc-800">
      <div className="flex items-center gap-2 font-semibold">
        <span className={cx("size-2 rounded-full", ok ? "bg-emerald-500" : "bg-amber-500")} />
        {status.local ? "Local AI" : "Cloud AI"} · {ok ? "ready" : "setup needed"}
      </div>
      <div className="mt-1 truncate text-zinc-500" title={status.model}>
        {status.model}
        {status.local && " · unlimited"}
      </div>
      <div className="mt-0.5 text-zinc-500">Web search: {status.webProvider ?? "off"}</div>
    </div>
  );
}

function SetupBanner({ message }: { message?: string }) {
  const { refreshStatus } = useApp();
  const cmd = message?.match(/Run: (.+)$/)?.[1];
  return (
    <div className="mb-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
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
        <button onClick={refreshStatus} className="rounded-lg bg-amber-100 px-3 py-1.5 font-semibold hover:bg-amber-200 dark:bg-amber-900/60 dark:hover:bg-amber-900">
          Check again
        </button>
      </div>
    </div>
  );
}
