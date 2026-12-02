import { useCallback, useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { stream, type Source, type StreamEvent } from "../api";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------- buttons & inputs ----------

type Variant = "primary" | "secondary" | "ghost" | "danger";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand-700 text-white shadow-sm hover:bg-brand-600 focus-visible:outline-brand-600 dark:bg-brand-200 dark:text-brand-950 dark:hover:bg-brand-100",
  secondary: "bg-white text-zinc-900 ring-1 ring-inset ring-zinc-300 hover:bg-zinc-50 dark:bg-ink dark:text-zinc-100 dark:ring-zinc-700 dark:hover:bg-zinc-800",
  ghost: "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800",
  danger: "text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-50 dark:text-red-400 dark:ring-red-900 dark:hover:bg-red-950",
};

export function Icon({ name, className, filled }: { name: string; className?: string; filled?: boolean }) {
  return (
    <span className={cx("icon", filled && "filled", className)} aria-hidden>
      {name}
    </span>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("shadowme.theme", next ? "dark" : "light");
    } catch {}
    setDark(next);
  };
  return (
    <button onClick={toggle} className={cx("grid size-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100", className)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      <Icon name={dark ? "light_mode" : "dark_mode"} />
    </button>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  icon,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; loading?: boolean; icon?: string }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "px-2.5 py-1.5 text-xs",
        size === "md" && "px-3.5 py-2 text-sm",
        size === "lg" && "px-5 py-3 text-base",
        VARIANTS[variant],
        className,
      )}
    >
      {loading ? <Spinner /> : icon && <Icon name={icon} className={size === "sm" ? "text-base" : "text-lg"} />}
      {children}
    </button>
  );
}

export function LinkButton({ variant = "primary", icon, className, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; icon?: string }) {
  return (
    <a {...props} className={cx("inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition", VARIANTS[variant], className)}>
      {icon && <Icon name={icon} className="text-lg" />}
      {children}
    </a>
  );
}

const field =
  "block rounded-lg border-0 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm ring-1 ring-inset ring-zinc-300 placeholder:text-zinc-400 focus:ring-2 focus:ring-inset focus:ring-brand-500 dark:bg-ink dark:text-zinc-100 dark:ring-zinc-700";

// Full width unless the caller sets its own width.
const width = (className?: string) => (/(^|\s)w-/.test(className ?? "") ? "" : "w-full");
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(field, width(className), className)} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(field, width(className), "resize-y", className)} />;
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(field, width(className), "pr-8 capitalize", className)} />;

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block space-y-1.5", className)}>
      <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
        {label} {hint && <span className="font-normal text-zinc-500">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

// ---------- layout ----------

export function Card({ title, actions, children, className, padded = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={cx("rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800", padded && "p-5 sm:p-6", className)}>
      {(title || actions) && (
        <header className={cx("mb-4 flex flex-wrap items-center justify-between gap-3", !padded && "px-5 pt-5 sm:px-6")}>
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-zinc-200 px-6 py-12 text-center dark:border-zinc-800">
      {icon && <div className="mb-3 text-3xl text-zinc-400">{icon}</div>}
      <h3 className="font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-md text-sm text-zinc-500">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: [T, string, number?][]; value: T; onChange: (t: T) => void }) {
  return (
    <nav className="-mb-px flex gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
      {tabs.map(([id, label, count]) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={cx(
            "border-b-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap transition",
            value === id ? "border-brand-600 text-brand-600 dark:text-brand-400" : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200",
          )}
        >
          {label}
          {!!count && <span className="ml-1.5 rounded-full bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">{count}</span>}
        </button>
      ))}
    </nav>
  );
}

export function Drawer({ onClose, children, wide }: { onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-zinc-950/40 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        className={cx("animate-slide-in h-full w-full overflow-y-auto bg-zinc-50 p-5 shadow-2xl sm:p-7 dark:bg-zinc-950", wide ? "max-w-4xl" : "max-w-3xl")}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </aside>
    </div>
  );
}

export function Modal({ onClose, title, children }: { onClose: () => void; title: string; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-zinc-950/40 p-4 pt-[8vh] backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-ink" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-4 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

// ---------- feedback ----------

export function Spinner({ label, className }: { label?: string; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2", className)}>
      <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
      {label && <span className="text-sm">{label}</span>}
    </span>
  );
}

export function ErrorBox({ message }: { message?: string }) {
  if (!message) return null;
  return <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900">{message}</div>;
}

const tone = (s: number) => (s >= 75 ? "good" : s >= 50 ? "mid" : "low");
const TONE_TEXT = { good: "text-emerald-600 dark:text-emerald-400", mid: "text-amber-600 dark:text-amber-400", low: "text-red-600 dark:text-red-400" };
const TONE_STROKE = { good: "stroke-emerald-500", mid: "stroke-amber-500", low: "stroke-red-500" };
const TONE_BG = { good: "bg-emerald-500", mid: "bg-amber-500", low: "bg-red-500" };
const TONE_PILL = {
  good: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900",
  mid: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900",
  low: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900",
};

export function ScoreRing({ score, size = 64, label, inner }: { score: number; size?: number; label?: string; inner?: string }) {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <div className="inline-flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label ?? "Score"} ${s} out of 100`} className="shrink-0">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={5} className="stroke-zinc-200 dark:stroke-zinc-800" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - s / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className={cx(TONE_STROKE[tone(s)], "transition-all duration-700")}
        />
        {inner && (
          <text x="50%" y="36%" dominantBaseline="central" textAnchor="middle" className="fill-zinc-500" fontSize={Math.max(10, size / 8)}>
            {inner}
          </text>
        )}
        <text x="50%" y={inner ? "58%" : "50%"} dominantBaseline="central" textAnchor="middle" className="fill-current font-bold tabular-nums" fontSize={size / 3.6}>
          {s}
        </text>
      </svg>
      {label && <span className="text-xs font-medium text-zinc-500">{label}</span>}
    </div>
  );
}

export function ScoreBar({ score, progress }: { score: number; progress?: boolean }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
      <div className={cx("h-full rounded-full transition-all duration-700", progress ? "bg-brand-500" : TONE_BG[tone(score)])} style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
    </div>
  );
}

/** A score number coloured by band. */
export function ScoreNumber({ score }: { score: number }) {
  return <span className={cx("font-semibold tabular-nums", TONE_TEXT[tone(score)])}>{Math.round(score)}</span>;
}

export function ScorePill({ score }: { score: number }) {
  return <span className={cx("inline-flex rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset tabular-nums", TONE_PILL[tone(score)])}>{Math.round(score)}</span>;
}

export function Badge({ children, color = "zinc" }: { children: ReactNode; color?: "zinc" | "brand" | "green" | "amber" | "red" | "blue" | "violet" }) {
  const map = {
    zinc: "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
    brand: "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-900/40 dark:text-brand-300 dark:ring-brand-800",
    green: TONE_PILL.good,
    amber: TONE_PILL.mid,
    red: TONE_PILL.low,
    blue: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-900",
    violet: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:ring-violet-900",
  };
  return <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", map[color])}>{children}</span>;
}

export function BulletList({ items, empty = "None", tone: t }: { items: string[]; empty?: string; tone?: "good" | "low" | "mid" }) {
  if (!items.length) return <p className="text-sm text-zinc-500">{empty}</p>;
  const dot = t ? TONE_BG[t] : "bg-brand-500";
  return (
    <ul className="space-y-2 text-sm">
      {items.map((x, i) => (
        <li key={i} className="flex gap-2.5">
          <span className={cx("mt-1.5 size-1.5 shrink-0 rounded-full", dot)} />
          <span>{x}</span>
        </li>
      ))}
    </ul>
  );
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cx("mb-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase", className)}>{children}</h3>;
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
    >
      {done ? "Copied ✓" : label}
    </Button>
  );
}

// ---------- markdown & sources ----------

DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A") {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
});

export function Markdown({ text, className }: { text: string; className?: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(text, { async: false }) as string), [text]);
  return <div className={cx("prose prose-sm prose-zinc max-w-none dark:prose-invert prose-headings:font-semibold prose-a:text-brand-600", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Sources({ sources }: { sources: Source[] }) {
  if (!sources.length) return null;
  return (
    <details className="text-sm text-zinc-500">
      <summary className="cursor-pointer select-none font-medium">{sources.length} sources</summary>
      <ul className="mt-2 space-y-1 pl-4">
        {sources.map((s) => (
          <li key={s.url} className="list-disc">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline">
              {s.title || s.url}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

// ---------- file upload ----------

export function FileDrop({ onFiles, multiple, label, busy, compact }: { onFiles: (f: File[]) => void; multiple?: boolean; label: string; busy?: boolean; compact?: boolean }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
      }}
      onClick={() => input.current?.click()}
      className={cx(
        "flex cursor-pointer items-center justify-center rounded-xl border-2 border-dashed text-center transition",
        compact ? "gap-2 px-4 py-4" : "flex-col px-6 py-8",
        over ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20" : "border-zinc-300 bg-zinc-50/50 hover:border-brand-400 dark:border-zinc-700 dark:bg-zinc-950/50",
      )}
    >
      <input ref={input} type="file" hidden multiple={multiple} accept=".pdf,.docx,.txt,.md" onChange={(e) => e.target.files && onFiles([...e.target.files])} />
      {compact ? (
        <Icon name="upload" className="text-brand-500" />
      ) : (
        <span className="mb-3 grid size-11 place-items-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-900/50 dark:text-brand-200">
          <Icon name="upload" />
        </span>
      )}
      {busy ? <Spinner label="Reading files…" /> : <p className="text-sm font-medium">{label}</p>}
      {!compact && <p className="mt-1 text-sm text-zinc-500">PDF, DOCX, TXT or MD</p>}
    </div>
  );
}

// ---------- streaming ----------

export function useStream() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const run = useCallback(async (url: string, body: unknown, onDone?: (text: string, sources: Source[], result: unknown) => void) => {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setText("");
    setStatus("Thinking…");
    setSources([]);
    setResult(null);
    setError("");
    setRunning(true);
    let full = "";
    let res: unknown = null;
    let failed = false;
    const got: Source[] = [];
    try {
      await stream(
        url,
        body,
        (e: StreamEvent) => {
          if (e.type === "text") {
            full += e.text;
            setText(full);
            setStatus("");
          } else if (e.type === "status") setStatus(e.text);
          else if (e.type === "source") {
            if (!got.some((x) => x.url === e.url)) got.push({ title: e.title, url: e.url });
            setSources([...got]);
          } else if (e.type === "result") {
            res = e.data;
            setResult(e.data);
          } else if (e.type === "error") {
            failed = true;
            setError(e.message);
          }
        },
        ctrl.signal,
      );
      if (!failed) onDone?.(full, got, res);
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError((err as Error).message);
    } finally {
      setRunning(false);
      setStatus("");
    }
  }, []);

  const stop = useCallback(() => abort.current?.abort(), []);
  return { text, status, sources, result, error, running, run, stop, setText, setError };
}

/** Live "12s" counter while something is running, with a hint once it gets slow. */
export function Elapsed({ running, slowHint = "Local AI on a laptop can take up to a minute. The first request after starting is the slowest." }: { running: boolean; slowHint?: string }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!running) return setSecs(0);
    const t0 = Date.now();
    const iv = setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(iv);
  }, [running]);
  if (!running) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 text-sm text-zinc-500">
      <Spinner />
      <span className="tabular-nums">Working… {secs}s</span>
      {secs >= 15 && <span className="text-xs">{slowHint}</span>}
    </span>
  );
}

/** Runs an async action with loading + error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError((e as Error).message);
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}
